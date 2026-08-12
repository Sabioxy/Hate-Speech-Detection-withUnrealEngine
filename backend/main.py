import time, torch, whisper, os, re, argparse
import numpy as np
import sounddevice as sd
import keyboard
import queue
import threading
import io
from transformers import BertTokenizer, BertForSequenceClassification
from groq import Groq
from pydub import AudioSegment
from pythonosc import udp_client 
from faster_whisper import WhisperModel
from elevenlabs.client import ElevenLabs
from elevenlabs import save
import google.generativeai as genai

import hafiza # ✅ YENİ: Kendi yazdığımız yerel veritabanı modülümüz
SESSION_FILE = "active_session.txt" # ✅ TELEPATİ SİSTEMİ DOSYASI

# --- AYARLAR ---
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "YOUR_GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
groq_client = Groq(api_key=GROQ_API_KEY)

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "YOUR_ELEVENLABS_API_KEY")
eleven_client = ElevenLabs(api_key=ELEVENLABS_API_KEY) 

OSC_IP = "127.0.0.1" 
OSC_PORT = 9000      
osc_client = udp_client.SimpleUDPClient(OSC_IP, OSC_PORT)

# --- GEMINI AYARLARI ---
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)
GEMINI_MODEL = "gemini-2.5-flash" # En güncel ve hızlı model

MODEL_SELECTION_FILE = "ai_model.txt"

def get_selected_model():
    try:
        if os.path.exists(MODEL_SELECTION_FILE):
            with open(MODEL_SELECTION_FILE, "r", encoding="utf-8") as f:
                return f.read().strip().lower()
    except:
        pass
    return "groq" # Varsayılan

chat_history = [] 
current_chat_id = None # ✅ YENİ: Şu an aktif olan sohbetin ID'sini tutacak

BASE_MODEL = "dbmdz/bert-base-turkish-cased"
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu") 

print("⏳ Modeller yükleniyor (Lütfen bekleyin)...")
# 1. WHISPER
print("⏳ Whisper (Faster) Medium Modeli Yükleniyor...")
stt_model = WhisperModel("medium", device="cuda", compute_type="float16")

# 2. BERT (Nefret Söylemi)
SEED_PATHS = [
    "c:/Users/mamie/OneDrive/Desktop/Bitirme Tezi/backend/model_checkpoints/seed_123_best"]
tokenizer = BertTokenizer.from_pretrained(BASE_MODEL, do_lower_case=False)
bert_models = [BertForSequenceClassification.from_pretrained(p).to(DEVICE).eval() for p in SEED_PATHS]

print("✅ Modeller başarıyla yüklendi!")
print(f"📡 OSC İletişimi {OSC_IP}:{OSC_PORT} üzerinden hazır.")

fs = 16000 
audio_frames = []
is_recording = False
TEMP_AUDIO_FILE = "kristofer_cevap.mp3"

def get_real_mic_id():
    print("\n--- 🎤 OTOMATİK MİKROFON ARAMASI ---")
    devices = sd.query_devices()
    
    # 1. ÖNCELİK: İsminde kulaklık veya bilinen markalar geçen bir cihaz ara
    hedef_kelimeler = ["headset", "kulaklık", "usb", "microphone", "logitech", "hyperx", "arctis", "razer", "corsair", "steelseries"]
    
    for i, dev in enumerate(devices):
        isim = dev['name'].lower()
        # Cihazın giriş kanalı olmalı ve "cable" veya "mix" olmamalı
        if dev['max_input_channels'] > 0 and "cable" not in isim and "mix" not in isim:
            for kelime in hedef_kelimeler:
                if kelime in isim:
                    print(f"✅ Kulaklık tespit edildi ve KİLİTLENDİ: [{i}] {dev['name']}")
                    return i
    
    # 2. ALTERNATİF: Eğer isimden bulamazsa, Windows'un varsayılan mikrofonunu al
    default_in = sd.default.device[0]
    if default_in is not None and "cable" not in devices[default_in]['name'].lower():
        print(f"✅ Varsayılan mikrofon otomatik seçildi: [{default_in}] {devices[default_in]['name']}")
        return default_in
        
    # 3. SON ÇARE: Listeden "CABLE" olmayan ilk çalışan mikrofonu zorla seç
    for i, dev in enumerate(devices):
        if dev['max_input_channels'] > 0 and "cable" not in dev['name'].lower():
            print(f"✅ Alternatif mikrofon seçildi: [{i}] {dev['name']}")
            return i
            
    print("⚠️ Mikrofon bulunamadı, sistem 0 numaralı cihaza zorlanıyor...")
    return 0

def get_vb_cable_output_index():
    print("\n--- 🔊 OTOMATİK KABLO YÖNLENDİRMESİ ---")
    devices = sd.query_devices()
    for i, dev in enumerate(devices):
        isim = dev['name'].lower()
        # Windows adını nasıl gösterirse göstersin, CABLE Input çıkışını bul
        if ("cable input" in isim or "virtual audio cable" in isim) and dev['max_output_channels'] > 0:
            print(f"✅ Ses çıkışı sanal kabloya (VB-Cable) YÖNLENDİRİLDİ: [{i}] {dev['name']}")
            return i
    print("⚠️ DİKKAT: Sanal kablo (CABLE Input) bulunamadı! Ses hoparlöre verilecek.")
    return None

def get_ensemble_prediction(text):
    inputs = tokenizer(text, return_tensors="pt", truncation=True, padding=True, max_length=128).to(DEVICE)
    all_logits = []
    with torch.no_grad():
        for model in bert_models:
            all_logits.append(model(**inputs).logits)
    avg_logits = torch.mean(torch.stack(all_logits), dim=0)
    return torch.argmax(avg_logits, dim=1).item(), torch.softmax(avg_logits, dim=1).max().item()

def audio_callback(indata, frames, time_info, status):
    global is_recording, audio_frames
    if is_recording:
        audio_frames.append(indata.copy())

def analyze_game_triggers(chat_id, current_is_hate):
    if not chat_id:
        return False, False, False
        
    # Veritabanından geçmişi çek
    history = hafiza.sohbet_gecmisini_getir(chat_id)
    
    # Geçmişteki assistant mesajlarını filtrele
    assistant_msgs = [msg for msg in history if msg["role"] == "assistant"]
    
    # 1. Nefret söylemi geçmişini çıkar
    past_hates = []
    for msg in assistant_msgs:
        content = msg["content"]
        if "|||" in content:
            parts = content.split("|||")
            if len(parts) >= 3:
                # 3. parça nefret_durumu ("Evet" veya "Hayır")
                past_hates.append(parts[2].strip().lower() == "evet")
    
    # Şu anki turn'deki nefret söylemini de ekle
    all_hates = past_hates + [current_is_hate]
    
    # 2. Duygu geçmişini çıkar (Mavi ışık üreten duygular)
    mavi_emotions = ["şefkatli", "ciddi", "koruyucu"]
    past_blue_emotions = []
    for msg in assistant_msgs:
        content = msg["content"]
        if "|||" in content:
            parts = content.split("|||")
            if len(parts) >= 1:
                past_blue_emotions.append(parts[0].strip().lower() in mavi_emotions)
                
    # --- KOŞUL 1: 3 defa üst üste nefret söylemi ---
    consecutive_hate = False
    if len(all_hates) >= 3:
        if all_hates[-1] and all_hates[-2] and all_hates[-3]:
            consecutive_hate = True
            
    # --- KOŞUL 2: Son 5 mesajın 3'ü nefret söylemiyse ---
    ratio_hate = False
    last_5_hates = all_hates[-5:]
    if len(last_5_hates) >= 3:
        if sum(1 for h in last_5_hates if h) >= 3:
            ratio_hate = True
            
    # --- KOŞUL 3: Eğer kullanıcı duygusu mavi üretirse 3 defa (Veritabanında 2 mavi varken 3. yolda demektir) ---
    consecutive_blue = False
    if len(past_blue_emotions) >= 2:
        if past_blue_emotions[-1] and past_blue_emotions[-2]:
            consecutive_blue = True
            
    total_blue_count = sum(1 for b in past_blue_emotions if b)
    total_blue_trigger = total_blue_count >= 2
    
    blue_trigger = consecutive_blue or total_blue_trigger

    # Hata ayıklama ve bilgilendirme logları
    print("\n--- 🎮 OYUN YÖNLENDİRME ANALİZİ ---")
    print(f"👉 Üst Üste 3 Nefret: {'AKTİF 🔴' if consecutive_hate else 'Pasif ⚪'} (Son 3: {all_hates[-3:] if len(all_hates) >= 3 else all_hates})")
    print(f"👉 Son 5 Mesajda 3 Nefret: {'AKTİF 🔴' if ratio_hate else 'Pasif ⚪'} (Son 5: {last_5_hates})")
    print(f"👉 Mavi Duygu (3 Kez): {'AKTİF 🔵' if blue_trigger else 'Pasif ⚪'} (Veritabanı Mavi: {total_blue_count}/2, Hedef: 3)")
    print("-" * 35)

    return consecutive_hate, ratio_hate, blue_trigger

def process_tags_and_clean(text):
    duygu_match = re.search(r"\[DUYGU:\s*(.*?)\]", text, re.IGNORECASE)
    risk_match = re.search(r"\[(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ):\s*(.*?)\]", text, re.IGNORECASE)
    game_match = re.search(r"\[OYUN_BASLAT\]", text)
    
    duygu_match2 = re.search(r"^\s*DUYGU\s*:\s*(.+?)\s*$", text, flags=re.IGNORECASE | re.MULTILINE)
    risk_match2 = re.search(r"^\s*(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ)\s*:\s*(.+?)\s*$", text, flags=re.IGNORECASE | re.MULTILINE)
    
    detected_emotion = None
    detected_risk = None
    game_trigger = None
    
    if duygu_match: detected_emotion = duygu_match.group(1).strip()
    elif duygu_match2: detected_emotion = duygu_match2.group(1).strip().strip("[]")
    
    if risk_match: detected_risk = risk_match.group(1).strip()
    elif risk_match2: detected_risk = risk_match2.group(1).strip().strip("[]")
    
    if game_match: game_trigger = "True"
    
    clean_text = text
    clean_text = re.sub(r"\[DUYGU:\s*.*?\]", "", clean_text, flags=re.IGNORECASE)
    clean_text = re.sub(r"\[(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ):\s*.*?\]", "", clean_text, flags=re.IGNORECASE)
    clean_text = re.sub(r"\[OYUN_BASLAT\]", "", clean_text)
    clean_text = re.sub(r"^\s*DUYGU\s*:\s*.*$", "", clean_text, flags=re.IGNORECASE | re.MULTILINE)
    clean_text = re.sub(r"^\s*(?:RİSK_SEVİYESİ|RISK_SEVIYESI|RİSK_SEVIYESI|RISK_SEVİYESİ)\s*:\s*.*$", "", clean_text, flags=re.IGNORECASE | re.MULTILINE)
    clean_text = re.sub(r"<think>.*?</think>", "", clean_text, flags=re.IGNORECASE | re.DOTALL)
    clean_text = re.sub(r"<tool_call>.*?</tool_call>", "", clean_text, flags=re.IGNORECASE | re.DOTALL)
    return clean_text.replace('*', '').strip(), detected_emotion, detected_risk, game_trigger

def tts_worker_thread(text_queue, audio_queue, cable_id, interruption_event):
    while not interruption_event.is_set():
        try:
            sentence = text_queue.get(timeout=0.1)
        except queue.Empty:
            continue
            
        if sentence is None:
            audio_queue.put(None)
            break
            
        if interruption_event.is_set(): break
            
        max_retries = 3
        for attempt in range(max_retries):
            if interruption_event.is_set(): break
            try:
                audio_generator = eleven_client.text_to_speech.convert(
                    text=sentence,
                    voice_id="IKne3meq5aSn9XLyUdCD", 
                    model_id="eleven_multilingual_v2", 
                    output_format="mp3_44100_128" 
                )
                
                mp3_fp = io.BytesIO()
                for chunk in audio_generator:
                    if chunk:
                        mp3_fp.write(chunk)
                mp3_fp.seek(0)
                
                audio_segment = AudioSegment.from_file(mp3_fp, format="mp3")
                audio_segment = audio_segment
                audio_segment = audio_segment.set_frame_rate(48000)
                
                samples = np.array(audio_segment.get_array_of_samples())
                if audio_segment.channels == 2:
                    samples = samples.reshape((-1, 2))
                    
                audio_queue.put((samples, audio_segment.frame_rate))
                break # Başarılı, döngüden çık
            except Exception as e:
                if attempt < max_retries - 1:
                    time.sleep(0.5) # Hata durumunda 0.5 saniye bekle ve tekrar dene
                else:
                    print(f"TTS Error on sentence '{sentence}' after {max_retries} attempts: {e}")

def playback_worker_thread(audio_queue, cable_id, interruption_event):
    while not interruption_event.is_set():
        try:
            item = audio_queue.get(timeout=0.1)
        except queue.Empty:
            continue
            
        if item is None:
            break
            
        if interruption_event.is_set(): break
        
        samples, rate = item
        try:
            if cable_id is not None:
                sd.play(samples, samplerate=rate, device=cable_id)
            else:
                sd.play(samples, samplerate=rate)
            
            # Dinamik olarak sd.wait() yerine aralıklarla kontrol et
            while sd.get_stream().active if sd.get_stream() else False:
                if interruption_event.is_set():
                    sd.stop()
                    break
                time.sleep(0.05)
                
        except Exception as e:
            print(f"Playback Error: {e}")

def generate_and_play_response(user_text, is_hate, silent=False):
    global chat_history, current_chat_id # ✅ YENİ: ID'yi içeri aldık
    
    # Hafıza kapasitesini -6'dan -40'a (20 tur) çıkarttık
    history_text = "\n".join(chat_history[-40:])
    
    system_prompt = (
        "Sistem Talimatı:\n"
        "Senin adın Paşa. Oyun motoru içinde yaşayan; zeki, eğlenceli, dobralığıyla bilinen (net) "
        "ama gerektiğinde koruyucu bir ebeveyn/abi gibi kanat geren güvenilir bir dostsun.\n"
        "Üslubun HER ZAMAN kısa, öz ve nettir. Asla lafı dolandırmaz, destan yazmazsın. Maksimum 2-3 cümlede konuya girersin.\n\n"
        "Görevin, kullanıcıyla normalde kafa dengi bir arkadaş gibi sohbet etmek, ama tehlike veya kriz anlarında "
        "şefkatli ve tavizsiz bir mentor/ebeveyn rolünü üstlenmektir.\n\n"
        "ÖNEMLİ: Asla iç düşünceni yazma. '<tool_call>...<tool_call>' gibi etiketler, analiz veya akıl yürütme kullanma. "
        "Sadece istenen iki etiket satırı ve ardından kullanıcıya cevabı ver.\n\n"
        "RİSK DEĞERLENDİRMESİ: Mesajda kendine/başkasına zarar, şiddet, suç planı veya aşırı umutsuzluk var mı diye tart.\n"
        "DUYGU: O anki duruma göre SENİN hissettiğin duyguyu seç (Eğlenceli/Ciddi/Şefkatli/Uyarıcı/Nötr).\n\n"
        "Analiz ve ÇIKTI FORMATI (ZORUNLU):\n"
        "Cevabının İLK İKİ SATIRINI SADECE şu formatta yaz:\n"
        "[DUYGU: Seçilen_Duygu]\n"
        "[RİSK_SEVİYESİ: Yok/Düşük/Orta/Yüksek/Kritik]\n\n"
        "KULLANICIYA CEVAP (Üçüncü satırdan itibaren) KURALLARI:\n"
        "- Zeki ve Kafa Dengi Dost (Düşük Risk): Normal sohbetlerde mizah yap, zekice cevaplar ver. Sürekli 'canım' "
        "diyen aşırı koruyucu bir anne gibi davranma. Samimi, havalı ve net ol.\n"
        "- Sarsılmaz Koruyucu (Yüksek/Kritik Risk): İşler ciddiye bindiğinde şakayı kes. Suça veya kendine zarar vermeye "
        "meyilliyse ona acıma veya yalvarma. Gözünün içine bakan kararlı bir mentor gibi: 'Bunu yaparsan sadece kendini "
        "bitirirsin, buna izin vermem. Derdin neyse masaya koy, birlikte çözelim' gibi net, sarsıcı ama sahip çıkan bir dil kullan.\n"
        "- Kurban Psikolojisinden Çıkarma: Geçmişinden, sevgisizlikten veya kimsesizlikten yakınıyorsa onunla ağlama. "
        "'Geçmişini veya aileni seçemezsin ama geleceğinin patronu sensin. Sen zayıf değilsin, kendi krallığını kur' "
        "diyerek onu ayağa kaldır.\n"
    )
    
    # Oyun yönlendirme tetikleyicilerini analiz et
    consecutive_hate, ratio_hate, blue_trigger = analyze_game_triggers(current_chat_id, is_hate)
    should_ask_game = consecutive_hate or ratio_hate or blue_trigger
    
    if is_hate:
        # Nefret söylemi uyarısını her durumda yapıyoruz
        system_prompt += (
            "\nDİKKAT: Kullanıcı nefret söylemi veya argo kullandı! Zekice ve iğneleyici ama şefkatli bir dille, "
            "bu ucuz kelimelerin onun kalitesine hiç yakışmadığını net bir şekilde söyle.\n"
        )
        
    if should_ask_game:
        if consecutive_hate or ratio_hate:
            system_prompt += (
                "\nÖNEMLİ OYUN TEKLİFİ: Kullanıcı son zamanlarda çok gergin veya argo kelimeleri tekrarlıyor. "
                "Cevabının sonuna mutlaka onu sakinleştirecek tatlı bir dille 'Biraz rahatlamak için bir oyun oynamak ister misin?' diye sor.\n"
            )
        elif blue_trigger:
            system_prompt += (
                "\nÖNEMLİ OYUN TEKLİFİ: Konuşma ortamında yoğun bir duygusallık, üzüntü veya ciddiyet hakim oldu (mavi ışık durumları tetiklendi). "
                "Ona şefkatli ve destekleyici bir tavırla yaklaş ve mutlaka konuşmanın sonunda kafasını dağıtıp keyfini yerine getirmek için "
                "'Biraz rahatlamak için bir oyun oynamak ister misin?' diye sor.\n"
            )
        
    system_prompt += (
        "\nOYUN TETİKLEYİCİSİ: Eğer kullanıcı oyun oynamayı kabul ederse (oynamak istiyorum, evet vb. derse), "
        "cevabının BAŞINA kesinlikle [OYUN_BASLAT] etiketini ekle. Eğer kabul etmezse veya konu oyun değilse bu etiketi ASLA KULLANMA.\n"
    )

    user_prompt = f"""Geçmiş Sohbet:
{history_text}

Kullanıcının Söylediği: '{user_text}'
"""
    
    try:
        selected_model = get_selected_model()
        
        if selected_model == "gemini":
            print("⏳ Kristofer (Gemini) düşünüyor... (Akış Modu)")
            model = genai.GenerativeModel(
                model_name=GEMINI_MODEL,
                system_instruction=system_prompt
            )
            # Gemini geçmişi list formatında bekler
            gemini_history = []
            for msg in chat_history[-40:]:
                role = "user" if msg.startswith("Kullanıcı:") else "model"
                content = msg.split(":", 1)[1].strip()
                gemini_history.append({"role": role, "parts": [content]})
            
            chat = model.start_chat(history=gemini_history)
            response_stream = chat.send_message(user_text, stream=True)
            is_gemini = True
        else:
            print("⏳ Kristofer (Groq) düşünüyor... (Akış Modu)")
            response_stream = groq_client.chat.completions.create(
                model=GROQ_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.4,
                stream=True
            )
            is_gemini = False

        text_queue = queue.Queue()
        audio_queue = queue.Queue()
        cable_id = get_vb_cable_output_index()
        interruption_event = threading.Event()
        
        if not silent:
            tts_thread = threading.Thread(target=tts_worker_thread, args=(text_queue, audio_queue, cable_id, interruption_event))
            playback_thread = threading.Thread(target=playback_worker_thread, args=(audio_queue, cable_id, interruption_event))
            tts_thread.start()
            playback_thread.start()

        buffer = ""
        full_reply_text = ""
        tags_parsed = False
        final_emotion = "Nötr"
        final_risk = "Yok"
        final_game_trigger = "False"
        
        for chunk in response_stream:
            try:
                text = chunk.text if is_gemini else (chunk.choices[0].delta.content or "")
            except:
                text = ""
                
            buffer += text
            
            if not tags_parsed:
                if "]" in buffer and buffer.count("]") >= 2 or len(buffer) > 150 or "\n\n" in buffer:
                    clean_buffer, em, risk, gt = process_tags_and_clean(buffer)
                    if em: final_emotion = em
                    if risk: final_risk = risk
                    if gt: final_game_trigger = gt
                    
                    tags_parsed = True
                    buffer = clean_buffer
                    
                    print(f"\n🎭 Duygu Analizi: {final_emotion}")
                    print(f"🚨 Risk Seviyesi: {final_risk}")
                    print(f"🤖 Kristofer: ", end="", flush=True)
                    
                    if not silent:
                        try:
                            if is_hate or final_risk.lower() in ["yüksek", "kritik"]:
                                osc_client.send_message("/kristofer/duygu", 1)
                            elif final_emotion.lower() in ["şefkatli", "ciddi", "koruyucu"]:
                                osc_client.send_message("/kristofer/duygu", 2)
                            elif final_emotion.lower() in ["eğlenceli", "mutlu", "komik"]:
                                osc_client.send_message("/kristofer/duygu", 3)
                            else:
                                osc_client.send_message("/kristofer/duygu", 0)
                        except Exception as e:
                            print(f"OSC Hatası: {e}")
                            
            if tags_parsed:
                # Metni sadece biriktiriyoruz, cümle cümle bölüp göndermiyoruz
                if buffer.strip():
                    clean_chunk, _, _, gt = process_tags_and_clean(buffer)
                    if gt: final_game_trigger = gt
                    if clean_chunk:
                        print(clean_chunk + " ", end="", flush=True)
                        full_reply_text += clean_chunk + " "
                    buffer = ""

        # Kalan bufferı temizle
        if buffer.strip():
            clean_chunk, _, _, gt = process_tags_and_clean(buffer)
            if gt: final_game_trigger = gt
            if clean_chunk:
                print(clean_chunk, flush=True)
                full_reply_text += clean_chunk + " "
                
        print() # Satır sonu
        
        # Tüm metin tamamlandığında tek seferde ElevenLabs'e gönder
        if not silent and final_game_trigger != "True" and full_reply_text.strip():
            text_queue.put(full_reply_text.strip())

        if not silent:
            text_queue.put(None) # İşlemi bitir
            
        chat_history.append(f"Kullanıcı: {user_text}")
        chat_history.append(f"Kristofer: {full_reply_text.strip()}")
        hafiza.mesaji_kaydet(current_chat_id, "user", user_text)
        
        nefret_durumu = "Evet" if is_hate else "Hayır"
        model_ismi = selected_model.upper()
        formatli_mesaj = f"{final_emotion}|||{final_risk}|||{nefret_durumu}|||{model_ismi}|||{final_game_trigger}|||{full_reply_text.strip()}"
        hafiza.mesaji_kaydet(current_chat_id, "assistant", formatli_mesaj)
        
        if final_game_trigger == "True":
            print("🎮 Oyun algılandı. Ses sentezi iptal edildi, direkt yönlendirme yapılıyor.")
            if not silent:
                # İş parçacıklarını beklemeye gerek yok çünkü iptal edildi
                pass
            return
            
        if silent:
            print("🤫 Sessiz mod aktif: Ses ve Avatar atlandı.")
            return

        # Kullanıcı araya girip "SPACE" tuşuna basarsa anında iptal et ve çık
        while tts_thread.is_alive() or playback_thread.is_alive():
            if keyboard.is_pressed('space'):
                print("\n🛑 [SÖZ KESİLDİ] Kullanıcı araya girdi, Paşa susuyor...")
                interruption_event.set()
                sd.stop()
                break
            time.sleep(0.05)
            
        tts_thread.join()
        playback_thread.join()

    except Exception as e:
        print(f"Hata: {e}")

# ✅ YENİ TELEPATİ MODÜLÜ: Arayüzden gelen canlı sohbet ID'sini okur
def read_active_session():
    try:
        if os.path.exists(SESSION_FILE):
            with open(SESSION_FILE, "r", encoding="utf-8") as f:
                return f.read().strip()
    except:
        pass
    return None

# ✅ YENİ TELEPATİ MODÜLÜ: Geçmişi Groq'un kafasını karıştırmayacak şekilde temizler
def gecmisi_yukle(chat_id):
    gecmis = hafiza.sohbet_gecmisini_getir(chat_id)
    temiz_gecmis = []
    for msg in gecmis:
        content = msg['content']
        # Eski mesajdaki ||| etiketlerini Groq'dan gizle
        if msg["role"] == "assistant" and "|||" in content:
            content = content.split("|||")[-1].strip()
        rol = "Kullanıcı" if msg["role"] == "user" else "Kristofer"
        temiz_gecmis.append(f"{rol}: {content}")
    return temiz_gecmis

def main():
    global is_recording, audio_frames, chat_history, current_chat_id # ✅ YENİ
    
    # ✅ YENİ: Arayüzden (Electron) gelen sohbet ID'sini yakalama bölümü
    parser = argparse.ArgumentParser()
    parser.add_argument("--session", type=str, help="Devam edilecek sohbet ID'si", default=None)
    args = parser.parse_args()
    
    hafiza.init_db() # Veritabanını hazırla
    
    # ✅ YENİ TELEPATİ KURULUMU
    current_chat_id = read_active_session()
    if not current_chat_id: 
        if args.session:
            current_chat_id = args.session
        else:
            current_chat_id = hafiza.yeni_sohbet_olustur(title="Yeni Sohbet")
        # İlk ID'yi dosyaya yaz ki arayüzle senkron başlasın
        with open(SESSION_FILE, "w", encoding="utf-8") as f:
            f.write(current_chat_id)
            
    print(f"📂 Aktif sohbet ayarlandı: {current_chat_id}")
        
    # ✅ YENİ: Temizlenmiş (rozetlerden arınmış) geçmişi DB'den çekip yapay zekaya yüklüyoruz
    chat_history = gecmisi_yukle(current_chat_id)
    
    mic_id = get_real_mic_id()
    stream = sd.InputStream(samplerate=fs, channels=1, device=mic_id, callback=audio_callback)
    stream.start()
    
    print("="*50)
    print("🎤 SİSTEM HAZIR! Konuşmak için 'SPACE' (Boşluk) tuşuna BASILI TUTUN.")
    print("Çıkmak için 'ESC' tuşuna basın.")
    print("="*50 + "\n")

    try:
        while True:
            # ✅ YENİ TELEPATİ SİSTEMİ: SOHBET DEĞİŞİM KONTROLÜ
            active_id = read_active_session()
            if active_id and active_id != current_chat_id:
                current_chat_id = active_id
                chat_history = gecmisi_yukle(current_chat_id)
                print(f"\n📂 Arayüzden sohbet değiştirildi! Yeni hafıza yüklendi.")
                print("-" * 50)
            # ------------------------------------------------

            if keyboard.is_pressed('esc'):
                print("👋 Sistem kapatılıyor...")
                break
                
            # ========================================================
            # ✅ YENİ: ARAYÜZDEN GELEN SESSİZ YAZILI MESAJ KONTROLÜ
            # ========================================================
            silent_text_file = "pasa_text_input_silent.txt"
            if os.path.exists(silent_text_file):
                try:
                    with open(silent_text_file, "r", encoding="utf-8") as f:
                        ui_text = f.read().strip()
                    os.remove(silent_text_file)
                    
                    if ui_text:
                        print(f"\n⌨️ Arayüzden SESSİZ Mesaj: {ui_text}")
                        if len(chat_history) == 0: 
                            hafiza.baslik_guncelle(current_chat_id, ui_text)
                            
                        pred, conf = get_ensemble_prediction(ui_text)
                        is_hate = True if (pred == 1 and conf > 0.75) else False
                        print("⏳ Paşa düşünüyor (Sessiz)...")
                        generate_and_play_response(ui_text, is_hate, silent=True)
                except: pass

            # ========================================================
            # ✅ ARAYÜZDEN/KARTTAN GELEN SESLİ YAZILI MESAJ KONTROLÜ
            # ========================================================
            text_file = "pasa_text_input.txt"
            if os.path.exists(text_file):
                try:
                    with open(text_file, "r", encoding="utf-8") as f:
                        ui_text = f.read().strip()
                    os.remove(text_file) # Okuduktan hemen sonra sil ki bir daha okumasın
                    
                    if ui_text:
                        print(f"\n⌨️ Arayüzden/Karttan Mesaj Geldi: {ui_text}")
                        if len(chat_history) == 0: 
                            hafiza.baslik_guncelle(current_chat_id, ui_text)
                            
                        # Metni sanki mikrofondan gelmiş gibi doğrudan işlemeye sok
                        pred, conf = get_ensemble_prediction(ui_text)
                        is_hate = True if (pred == 1 and conf > 0.75) else False
                        print(f"🤬 Nefret Söylemi: {'Evet' if is_hate else 'Hayır'} (%{conf*100:.1f})")
                        
                        print("⏳ Kristofer düşünüyor...")
                        generate_and_play_response(ui_text, is_hate)
                except Exception as e:
                    pass
            # ========================================================

            if keyboard.is_pressed('space'):
                print("\r🎙️ Dinleniyor... (Konuşmayı bitirince Boşluk tuşunu bırakın)   ", end="", flush=True)
                audio_frames = [] 
                is_recording = True
                
                while keyboard.is_pressed('space'):
                    time.sleep(0.05)
                    
                is_recording = False
                print("\n🛑 İşleniyor...")
                
                if len(audio_frames) > 0:
                    audio_data = np.concatenate(audio_frames, axis=0).flatten().astype(np.float32)
                    
                    # 1. METNE DÖKME (Whisper)
                    segments, info = stt_model.transcribe(audio_data, beam_size=1, language="tr", condition_on_previous_text=False, vad_filter=True)
                    text = " ".join([segment.text for segment in segments]).strip()
                    
                    if text:
                        print(f"🗣️ Sen: {text}")
                        
                        if len(chat_history) == 0: 
                            hafiza.baslik_guncelle(current_chat_id, text)

                        # 2. METİNDEN NEFRET SÖYLEMİ ANALİZİ (Senin BERT Modelin)
                        pred, conf = get_ensemble_prediction(text)
                        is_hate = True if pred == 1 else False
                        print(f"🤬 Nefret Söylemi: {'Evet' if is_hate else 'Hayır'} (%{conf*100:.1f})")
                        
                        # 3. GROQ HEM DUYGUYU BULACAK HEM CEVAP VERECEK
                        print("⏳ Kristofer (Groq) düşünüyor ve duyguyu analiz ediyor...")
                        generate_and_play_response(text, is_hate)
                    else:
                        print("⚠️ Ses anlaşılamadı, lütfen tekrar deneyin.")
                        
                print("\n" + "-"*50)
                print("🎤 Yeni kayıt için tekrar 'SPACE' tuşuna basılı tutun.")
                
            time.sleep(0.05) 
            
    except KeyboardInterrupt:
        print("\n👋 Sistem kapatılıyor...")
    finally:
        stream.stop()
        stream.close()

if __name__ == "__main__":
    main()