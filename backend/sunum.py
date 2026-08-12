import time, torch, os, re, threading
import numpy as np
import sounddevice as sd
import customtkinter as ctk
from transformers import BertTokenizer, BertForSequenceClassification
from groq import Groq
from pydub import AudioSegment
from faster_whisper import WhisperModel
from elevenlabs.client import ElevenLabs

# --- AYARLAR ---
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "YOUR_GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
groq_client = Groq(api_key=GROQ_API_KEY)

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "YOUR_ELEVENLABS_API_KEY")
eleven_client = ElevenLabs(api_key=ELEVENLABS_API_KEY) 

BASE_MODEL = "dbmdz/bert-base-turkish-cased"
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu") 

SEED_PATHS = [
    "c:/Users/mamie/OneDrive/Desktop/Bitirme Tezi/backend/model_checkpoints/seed_123_best"
]

TEMP_AUDIO_FILE = "kristofer_cevap.mp3"
FS = 16000 

# Arayüz Teması
ctk.set_appearance_mode("Dark")
ctk.set_default_color_theme("blue")

class PasaApp(ctk.CTk):
    def __init__(self):
        super().__init__()

        self.title("Paşa - Yapay Zeka Sesli Asistan")
        self.geometry("950x650") # Arayüzü biraz genişlettik
        self.grid_columnconfigure(0, weight=1)
        self.grid_rowconfigure(1, weight=1)

        self.chat_history = []
        self.audio_frames = []
        self.is_recording = False
        self.stream = None
        self.models_loaded = False

        # --- ÜST PANEL (Durum ve Mikrofon) ---
        self.top_frame = ctk.CTkFrame(self)
        self.top_frame.grid(row=0, column=0, padx=20, pady=20, sticky="ew")
        self.top_frame.grid_columnconfigure(0, weight=1)
        self.top_frame.grid_columnconfigure(1, weight=1)
        
        self.status_label = ctk.CTkLabel(self.top_frame, text="⏳ Modeller yükleniyor, lütfen bekleyin...", font=("Arial", 16, "bold"), text_color="orange")
        self.status_label.grid(row=0, column=0, pady=10, padx=10, sticky="w")

        # Mikrofon Seçici
        self.mic_devices = self.get_valid_mics()
        self.mic_names = [dev['name'] for dev in self.mic_devices]
        
        self.mic_var = ctk.StringVar(value=self.mic_names[0] if self.mic_names else "Mikrofon Bulunamadı")
        self.mic_dropdown = ctk.CTkOptionMenu(self.top_frame, variable=self.mic_var, values=self.mic_names, command=self.change_mic)
        self.mic_dropdown.grid(row=0, column=1, pady=10, padx=10, sticky="e")


        # --- ORTA PANEL (Sohbet ve Analiz) ---
        self.content_frame = ctk.CTkFrame(self, fg_color="transparent")
        self.content_frame.grid(row=1, column=0, padx=20, sticky="nsew")
        self.content_frame.grid_columnconfigure(0, weight=3) # Sohbet kutusu daha geniş
        self.content_frame.grid_columnconfigure(1, weight=1) # Analiz paneli daha dar

        # Sohbet Kutusu (Sol)
        self.chat_box = ctk.CTkTextbox(self.content_frame, font=("Arial", 14), wrap="word", state="disabled")
        self.chat_box.grid(row=0, column=0, padx=(0, 10), sticky="nsew")

        # Analiz Paneli (Sağ)
        self.analysis_frame = ctk.CTkFrame(self.content_frame)
        self.analysis_frame.grid(row=0, column=1, sticky="nsew")
        
        # Analiz Başlığı
        ctk.CTkLabel(self.analysis_frame, text="Gelişmiş Analiz", font=("Arial", 16, "bold")).pack(pady=(15, 5))
        
        # Dinamik Emoji
        self.emoji_label = ctk.CTkLabel(self.analysis_frame, text="🤖", font=("Arial", 70))
        self.emoji_label.pack(pady=10)

        # Duygu, Risk ve Nefret Söylemi Etiketleri
        self.emotion_label = ctk.CTkLabel(self.analysis_frame, text="🎭 Duygu: Bekleniyor...", font=("Arial", 14))
        self.emotion_label.pack(pady=5, padx=10, anchor="w")

        self.risk_label = ctk.CTkLabel(self.analysis_frame, text="⚠️ Risk: Bekleniyor...", font=("Arial", 14))
        self.risk_label.pack(pady=5, padx=10, anchor="w")

        self.hate_label = ctk.CTkLabel(self.analysis_frame, text="🤬 Nefret Söylemi: Bekleniyor...", font=("Arial", 14))
        self.hate_label.pack(pady=5, padx=10, anchor="w")


        # --- ALT PANEL (Bas Konuş Butonu) ---
        self.btn_frame = ctk.CTkFrame(self, fg_color="transparent")
        self.btn_frame.grid(row=2, column=0, padx=20, pady=20, sticky="ew")
        
        self.talk_btn = ctk.CTkButton(self.btn_frame, text="🎙️ BAS VE KONUŞ", height=60, font=("Arial", 20, "bold"), state="disabled")
        self.talk_btn.pack(fill="x")
        
        self.talk_btn.bind("<ButtonPress-1>", self.start_recording)
        self.talk_btn.bind("<ButtonRelease-1>", self.stop_recording)

        # Arka planda modelleri yükle
        threading.Thread(target=self.load_models, daemon=True).start()

    def get_valid_mics(self):
        devices = sd.query_devices()
        valid_mics = []
        for i, dev in enumerate(devices):
            if dev['max_input_channels'] > 0 and "CABLE" not in dev['name']:
                valid_mics.append({'id': i, 'name': f"[{i}] {dev['name']}"})
        return valid_mics

    def get_vb_cable_output_index(self):
        devices = sd.query_devices()
        for i, dev in enumerate(devices):
            if "CABLE Input" in dev['name'] and dev['max_output_channels'] > 0:
                return i
        return None

    def change_mic(self, choice):
        if not self.models_loaded: return
        self.start_audio_stream()

    def log_chat(self, sender, text):
        self.chat_box.configure(state="normal")
        self.chat_box.insert("end", f"{sender}: ", "bold")
        self.chat_box.insert("end", f"{text}\n\n")
        self.chat_box.see("end")
        self.chat_box.configure(state="disabled")

    def set_status(self, text, color="white"):
        self.status_label.configure(text=text, text_color=color)

    def update_analysis_ui(self, is_hate, conf, emotion, risk):
        # Nefret söylemi renk ayarı
        hate_text = f"🤬 Nefret Söylemi: {'Evet' if is_hate else 'Hayır'} (%{conf*100:.1f})"
        hate_color = "#ff4d4d" if is_hate else "#4CAF50" # Kırmızı veya Yeşil
        self.hate_label.configure(text=hate_text, text_color=hate_color)

        # Emoji ve Duygu Renk Belirleme Mantığı
        emoji = "🤖"
        emotion_color = "white"
        e_lower = emotion.lower()
        r_lower = risk.lower()

        if is_hate or r_lower in ["yüksek", "kritik"]:
            emoji = "🚨" # Tehlike / Uyarı
            emotion_color = "#ff4d4d"
        elif any(w in e_lower for w in ["şefkatli", "koruyucu", "mentor"]):
            emoji = "💙" # Güven veren abi/ebeveyn
            emotion_color = "#4DA6FF"
        elif any(w in e_lower for w in ["eğlenceli", "mutlu", "komik"]):
            emoji = "😎" # Kafa dengi
            emotion_color = "#FFD700"
        elif any(w in e_lower for w in ["ciddi", "uyarıcı"]):
            emoji = "🤨" # Ciddi duruş
            emotion_color = "#FFA500"
        else:
            emoji = "😐" # Nötr
            emotion_color = "white"

        self.emoji_label.configure(text=emoji, text_color=emotion_color)
        self.emotion_label.configure(text=f"🎭 Duygu: {emotion}", text_color=emotion_color)
        
        risk_color = "#ff4d4d" if r_lower in ["yüksek", "kritik"] else ("#FFA500" if r_lower == "orta" else "white")
        self.risk_label.configure(text=f"⚠️ Risk: {risk}", text_color=risk_color)

    def load_models(self):
        try:
            self.set_status("⏳ Whisper Modeli Yükleniyor...", "orange")
            self.stt_model = WhisperModel("medium", device="cuda" if torch.cuda.is_available() else "cpu", compute_type="float16" if torch.cuda.is_available() else "int8")

            self.set_status("⏳ BERT Modelleri Yükleniyor...", "orange")
            self.tokenizer = BertTokenizer.from_pretrained(BASE_MODEL, do_lower_case=False)
            
            self.bert_models = []
            for p in SEED_PATHS:
                if os.path.exists(p):
                    model = BertForSequenceClassification.from_pretrained(p).to(DEVICE).eval()
                    self.bert_models.append(model)
                else:
                    print(f"Uyarı: {p} bulunamadı, bu model atlanıyor.")

            self.models_loaded = True
            self.start_audio_stream()
            
            self.talk_btn.configure(state="normal")
            self.set_status("✅ Sistem Hazır! Konuşmak için butona basılı tutun.", "#4CAF50")
            self.log_chat("Sistem", "Tüm modeller yüklendi ve kullanıma hazır.")
            
        except Exception as e:
            self.set_status(f"❌ Hata: {str(e)}", "#ff4d4d")
            print(f"Model Yükleme Hatası: {e}")

    def audio_callback(self, indata, frames, time_info, status):
        if self.is_recording:
            self.audio_frames.append(indata.copy())

    def start_audio_stream(self):
        if self.stream is not None:
            self.stream.stop()
            self.stream.close()
            
        selected_mic_name = self.mic_var.get()
        mic_id = next((dev['id'] for dev in self.mic_devices if dev['name'] == selected_mic_name), None)
        
        if mic_id is not None:
            self.stream = sd.InputStream(samplerate=FS, channels=1, device=mic_id, callback=self.audio_callback)
            self.stream.start()

    def start_recording(self, event):
        if not self.models_loaded: return
        self.audio_frames = []
        self.is_recording = True
        self.set_status("🎙️ Dinleniyor... (Konuşun)", "#4DA6FF")

    def stop_recording(self, event):
        if not self.is_recording: return
        self.is_recording = False
        self.set_status("🛑 İşleniyor...", "orange")
        
        threading.Thread(target=self.process_audio, daemon=True).start()

    def get_ensemble_prediction(self, text):
        if not self.bert_models:
            return 0, 1.0 
        
        inputs = self.tokenizer(text, return_tensors="pt", truncation=True, padding=True, max_length=128).to(DEVICE)
        all_logits = []
        with torch.no_grad():
            for model in self.bert_models:
                all_logits.append(model(**inputs).logits)
        avg_logits = torch.mean(torch.stack(all_logits), dim=0)
        return torch.argmax(avg_logits, dim=1).item(), torch.softmax(avg_logits, dim=1).max().item()

    def process_audio(self):
        if len(self.audio_frames) == 0:
            self.set_status("⚠️ Ses alınamadı.", "yellow")
            return

        audio_data = np.concatenate(self.audio_frames, axis=0).flatten().astype(np.float32)

        # 1. METNE DÖKME (Whisper)
        self.set_status("⚙️ Sesi yazıya döküyor...", "orange")
        segments, _ = self.stt_model.transcribe(audio_data, beam_size=1, language="tr", condition_on_previous_text=False, vad_filter=True)
        user_text = " ".join([segment.text for segment in segments]).strip()

        if not user_text:
            self.set_status("⚠️ Ses anlaşılamadı, tekrar deneyin.", "yellow")
            return

        self.log_chat("Sen", user_text)

        # 2. NEFRET SÖYLEMİ (BERT)
        pred, conf = self.get_ensemble_prediction(user_text)
        is_hate = True if pred == 1 else False
        
        # İşlem sürerken ön bilgiyi arayüze yansıt (Duygu henüz yok)
        self.update_analysis_ui(is_hate, conf, "Bekleniyor...", "Bekleniyor...")

        # 3. GROQ CEVAP
        self.set_status("🧠 Paşa düşünüyor...", "orange")
        history_text = "\n".join(self.chat_history[-6:])
        
        system_prompt = (
            "Sistem Talimatı:\n"
            "Senin adın Paşa. zeki, eğlenceli, dobralığıyla bilinen (net) "
            "ama gerektiğinde koruyucu bir ebeveyn/abi gibi kanat geren güvenilir bir dostsun.\n"
            "Üslubun HER ZAMAN kısa, öz ve nettir. Asla lafı dolandırmaz, destan yazmazsın. Maksimum 2-3 cümlede konuya girersin.\n\n"
            "Görevin, kullanıcıyla normalde kafa dengi bir arkadaş gibi sohbet etmek, ama tehlike veya kriz anlarında "
            "şefkatli ve tavizsiz bir mentor/ebeveyn rolünü üstlenmektir.\n\n"
            "ÖNEMLİ: Asla iç düşünceni yazma.\n\n"
            "RİSK DEĞERLENDİRMESİ: Mesajda kendine/başkasına zarar, şiddet, suç planı veya aşırı umutsuzluk var mı diye tart.\n"
            "DUYGU: O anki duruma göre SENİN hissettiğin duyguyu seç (Eğlenceli/Ciddi/Şefkatli/Uyarıcı/Nötr).\n\n"
            "Analiz ve ÇIKTI FORMATI (ZORUNLU):\n"
            "Cevabının İLK İKİ SATIRINI SADECE şu formatta yaz:\n"
            "[DUYGU: Seçilen_Duygu]\n"
            "[RİSK_SEVİYESİ: Yok/Düşük/Orta/Yüksek/Kritik]\n\n"
            "KULLANICIYA CEVAP (Üçüncü satırdan itibaren) KURALLARI:\n"
            "- Zeki ve Kafa Dengi Dost (Düşük Risk): Normal sohbetlerde mizah yap.\n"
            "- Sarsılmaz Koruyucu (Yüksek/Kritik Risk): İşler ciddiye bindiğinde şakayı kes.\n"
        )
        
        if is_hate:
            system_prompt += (
                "\nDİKKAT: Kullanıcı nefret söylemi veya argo kullandı! Zekice ve iğneleyici ama şefkatli bir dille, "
                "bu ucuz kelimelerin onun kalitesine hiç yakışmadığını net bir şekilde söyle.\n"
            )

        user_prompt = f"Geçmiş Sohbet:\n{history_text}\n\nKullanıcının Söylediği: '{user_text}'"

        try:
            response = groq_client.chat.completions.create(
                model=GROQ_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.4,
            )
            raw_text = (response.choices[0].message.content or "").strip()
            
            # --- ETİKETLERİ AYIKLAMA (REGEX) ---
            raw_text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.IGNORECASE | re.DOTALL).strip()
            raw_text = re.sub(r"<tool_call>.*?</tool_call>", "", raw_text, flags=re.IGNORECASE | re.DOTALL).strip()
            
            detected_emotion = "Nötr"
            detected_risk = "Yok"
            
            duygu_match = re.search(r"\[DUYGU:\s*(.*?)\]", raw_text, re.IGNORECASE)
            risk_match = re.search(r"\[(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ):\s*(.*?)\]", raw_text, re.IGNORECASE)

            # Köşeli parantezsiz versiyonlar için yedek kontrol
            duygu_match2 = re.search(r"^\s*DUYGU\s*:\s*(.+?)\s*$", raw_text, flags=re.IGNORECASE | re.MULTILINE)
            risk_match2 = re.search(r"^\s*(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ)\s*:\s*(.+?)\s*$", raw_text, flags=re.IGNORECASE | re.MULTILINE)
            
            if duygu_match: detected_emotion = duygu_match.group(1).strip()
            elif duygu_match2: detected_emotion = duygu_match2.group(1).strip().strip("[]")

            if risk_match: detected_risk = risk_match.group(1).strip()
            elif risk_match2: detected_risk = risk_match2.group(1).strip().strip("[]")

            # Etiketleri silip temiz metni al
            reply_text = re.sub(r"\[DUYGU:\s*.*?\]", "", raw_text, flags=re.IGNORECASE)
            reply_text = re.sub(r"\[(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ):\s*.*?\]", "", reply_text, flags=re.IGNORECASE)
            reply_text = re.sub(r"^\s*DUYGU\s*:\s*.*$", "", reply_text, flags=re.IGNORECASE | re.MULTILINE)
            reply_text = re.sub(r"^\s*(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ)\s*:\s*.*$", "", reply_text, flags=re.IGNORECASE | re.MULTILINE)
            reply_text = reply_text.replace('*', '').strip()

            if not reply_text:
                reply_text = raw_text.replace('*', '').strip()

            # TAM ANALİZİ ARAYÜZE GÖNDER
            self.update_analysis_ui(is_hate, conf, detected_emotion, detected_risk)

            self.log_chat("Paşa", reply_text)
            self.chat_history.append(f"Kullanıcı: {user_text}")
            self.chat_history.append(f"Paşa: {reply_text}")

            # 4. SESLENDİRME (ElevenLabs)
            self.set_status("🔊 Cevap seslendiriliyor...", "#4DA6FF")
            audio_generator = eleven_client.text_to_speech.convert(
                text=reply_text,
                voice_id="IKne3meq5aSn9XLyUdCD", 
                model_id="eleven_multilingual_v2", 
                output_format="mp3_44100_128" 
            )
            
            with open(TEMP_AUDIO_FILE, "wb") as f:
                for chunk in audio_generator:
                    if chunk:
                        f.write(chunk)
            
            audio_segment = AudioSegment.from_file(TEMP_AUDIO_FILE, format="mp3")
            audio_segment = audio_segment.set_frame_rate(48000)
            audio_segment = audio_segment - 4
            audio_segment = audio_segment + AudioSegment.silent(duration=800)
            
            samples = np.array(audio_segment.get_array_of_samples())
            if audio_segment.channels == 2:
                samples = samples.reshape((-1, 2))
                
            cable_id = self.get_vb_cable_output_index()
            if cable_id is not None:
                sd.play(samples, samplerate=audio_segment.frame_rate, device=cable_id)
            else:
                sd.play(samples, samplerate=audio_segment.frame_rate)
            sd.wait()

            if os.path.exists(TEMP_AUDIO_FILE):
                os.remove(TEMP_AUDIO_FILE)
                
            self.set_status("✅ Sistem Hazır! Konuşmak için butona basılı tutun.", "#4CAF50")

        except Exception as e:
            self.set_status("❌ Bir hata oluştu.", "#ff4d4d")
            print(f"Hata detayları: {e}")

if __name__ == "__main__":
    app = PasaApp()
    app.mainloop()