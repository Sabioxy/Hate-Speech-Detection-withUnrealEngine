# Paşa - AI Voice Assistant & Hate Speech Detection 🎙️🤖

*(Türkçe açıklamalar aşağıdadır / Scroll down for Turkish description)*

This project includes the backend and interface for an advanced AI voice assistant (**Paşa**) capable of real-time hate speech detection and dynamic tone adaptation based on the user's emotional state.

## 🌟 Features

- **Hate Speech Detection**: Instantly detects harmful and offensive language using a fine-tuned Turkish BERT model (`dbmdz/bert-base-turkish-cased`).
- **Dynamic Emotion & Risk Analysis**: Analyzes the user's emotional state to dynamically switch between the roles of a "fun friend" and a "protective mentor".
- **Ultra-Fast Voice Recognition**: Converts speech to text with very low latency using `faster_whisper` technology.
- **Realistic Voice Synthesis**: Ensures a high-quality, expressive, and natural voice for Paşa with ElevenLabs integration.
- **Smart Memory System**: Remembers past conversations and user sessions using a local SQLite database.
- **Custom UI Experience**: Easily controlled via a modern user interface built with Electron and CustomTkinter.

## 🎮 Unreal Engine Integration (3D Avatar & Animation)

One of the most striking features of the project is that the complex AI data processed in the Python backend comes to life within **Unreal Engine**.

- **Real-Time Communication (OSC):** All data flow between the Python backend and Unreal Engine is handled via the **OSC (Open Sound Control)** protocol over the local network with near-zero latency.
- **Dynamic Facial and Emotion Animations:** The emotional state (Compassionate, Entertaining, Warning, etc.) and risk level analyzed by the AI assistant are instantly transferred to the game engine. The 3D avatar dynamically alters its facial expressions (blendshapes) and body language based on these parameters.
- **Live Voice and Lip-Sync:** The synthesized high-quality speech is designed to work perfectly in sync with the avatar's lip movements in Unreal Engine, creating a highly realistic conversational experience.
- **Interactive Experience:** In the event of the user using hate speech or risky words, the avatar's lighting, color, and overall demeanor react dramatically.

## 🚀 Setup (EN)

1. Clone the repository to your computer:
   ```bash
   git clone https://github.com/Sabioxy/Hate-Speech-Detection-withUnrealEngine.git
   ```
2. Install the required Python libraries.
3. Add your API keys (GROQ, ELEVENLABS, GEMINI) to the system as environment variables.
4. Run the `backend/main.py` or `backend/sunum.py` file to start the core system.
5. *(Optional)* Open the Unreal Engine project and make sure the OSC port is listening (Default Port: 9000).

---

# 🇹🇷 Türkçe Açıklama

Bu proje, gerçek zamanlı nefret söylemi tespiti yapabilen, duygu analizi ile kullanıcının ruh haline göre tonunu değiştirebilen gelişmiş bir yapay zeka sesli asistan (Paşa) altyapısını ve arayüzünü içerir. 

## 🌟 Özellikler

- **Nefret Söylemi Tespiti**: Eğitilmiş Türkçe BERT modeli (`dbmdz/bert-base-turkish-cased`) kullanarak zararlı ve saldırgan dili anında tespit eder.
- **Dinamik Duygu ve Risk Analizi**: Kullanıcının duygusal durumunu analiz ederek "eğlenceli bir dost" veya "koruyucu bir mentor" rollerine bürünebilir.
- **Ultra Hızlı Ses Tanıma**: `faster_whisper` teknolojisi sayesinde sesi çok düşük gecikmeyle metne dönüştürür.
- **Gerçekçi Ses Sentezi**: ElevenLabs entegrasyonu ile Paşa'nın yüksek kaliteli ve doğal bir sese sahip olmasını sağlar.
- **Akıllı Hafıza Sistemi**: Yerel SQLite veritabanı sayesinde geçmiş konuşmaları ve kullanıcı oturumlarını hatırlar.
- **Özel Arayüz Deneyimi**: Electron ve CustomTkinter tabanlı modern bir kullanıcı arayüzü ile sistem kolayca kontrol edilir.

## 🎮 Unreal Engine Entegrasyonu (3D Avatar & Animasyon)

Projenin en can alıcı noktalarından biri, Python arka planında işlenen karmaşık yapay zeka verilerinin **Unreal Engine** içerisinde hayat bulmasıdır. 

- **Gerçek Zamanlı İletişim (OSC):** Python arka ucu ile Unreal Engine arasındaki tüm veri akışı, yerel ağ üzerinden çok düşük gecikmeli **OSC (Open Sound Control)** protokolü ile sağlanır. 
- **Dinamik Yüz ve Duygu Animasyonları:** Yapay zeka asistanı "Paşa"nın analiz ettiği duygu durumu (Şefkatli, Eğlenceli, Uyarıcı vb.) ve risk seviyesi anında oyun motoruna aktarılır. 3D avatar bu parametrelere göre yüz ifadelerini (blendshapes) ve vücut dilini anında değiştirir.
- **Canlı Ses ve Dudak Senkronizasyonu (Lip-Sync):** Sentezlenen yüksek kaliteli konuşma sesi, Unreal Engine içindeki avatarın dudak hareketleriyle eşzamanlı çalışacak şekilde tasarlanmıştır. Bu sayede karşılıklı gerçek bir diyalog hissi yaratılır.
- **İnteraktif Deneyim:** Kullanıcının nefret söylemi kullanması veya riskli kelimeler sarf etmesi durumunda, avatarın rengi, ışıklandırması ve tavrı dramatik bir şekilde tepki verir.

## 🚀 Kurulum (TR)

1. Projeyi bilgisayarınıza klonlayın:
   ```bash
   git clone https://github.com/Sabioxy/Hate-Speech-Detection-withUnrealEngine.git
   ```
2. Gerekli kütüphaneleri yükleyin.
3. API anahtarlarınızı (GROQ, ELEVENLABS, GEMINI) çevresel değişkenler (environment variables) olarak sisteme tanıtın.
4. Çekirdek sistemi başlatmak için `backend/main.py` veya `backend/sunum.py` dosyasını çalıştırın.
5. *(Opsiyonel)* Unreal Engine projesini açarak OSC portunun dinlendiğinden emin olun (Varsayılan Port: 9000).

---

## 📸 Ekran Görüntüleri / Screenshots

<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20114104.png" width="45%" />
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20114228.png" width="45%" />
</p>

<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20173230.png" width="45%" />
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20184943.png" width="45%" />
</p>

<details>
<summary><strong>Daha Fazla Görsel Göster / Show More Images</strong></summary>
<br>

<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20115958.png" width="80%" />
</p>
<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20182331.png" width="80%" />
</p>
<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20114247.png" width="80%" />
</p>
<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20182419.png" width="80%" />
</p>
<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20182451.png" width="80%" />
</p>

</details>

## 🛠 Technologies / Kullanılan Teknolojiler
- **AI:** Python, PyTorch, Transformers (HuggingFace)
- **Models:** Faster Whisper, ElevenLabs, Groq / Gemini, Bert
- **Engine & Communication:** Unreal Engine 5 (OSC Protocol), PythonOSC
- **UI:** Electron, React, CustomTkinter
