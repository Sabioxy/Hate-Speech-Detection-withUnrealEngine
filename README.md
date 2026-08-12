# Paşa - AI Voice Assistant & Hate Speech Detection 🎙️🤖

Bu proje, gerçek zamanlı nefret söylemi tespiti yapabilen, duygu analizi ile kullanıcının ruh haline göre tonunu değiştirebilen gelişmiş bir yapay zeka sesli asistan (Paşa) altyapısını ve arayüzünü içerir. 

## 🌟 Özellikler (Features)

- **Nefret Söylemi Tespiti**: Eğitilmiş Türkçe BERT modeli (`dbmdz/bert-base-turkish-cased`) kullanarak zararlı ve saldırgan dili anında tespit eder.
- **Dinamik Duygu ve Risk Analizi**: Kullanıcının duygusal durumunu analiz ederek "eğlenceli bir dost" veya "koruyucu bir mentor" rollerine bürünebilir.
- **Ultra Hızlı Ses Tanıma**: `faster_whisper` teknolojisi sayesinde sesi çok düşük gecikmeyle metne dönüştürür.
- **Gerçekçi Ses Sentezi**: ElevenLabs entegrasyonu ile Paşa'nın yüksek kaliteli ve doğal bir sese sahip olmasını sağlar.
- **Akıllı Hafıza Sistemi**: Yerel SQLite veritabanı sayesinde geçmiş konuşmaları ve kullanıcı oturumlarını hatırlar.
- **Unreal Engine / Electron UI Entegrasyonu**: OSC (Open Sound Control) üzerinden 3D avatarlarla haberleşebilir ve özel geliştirilmiş arayüze sahiptir.

## 📸 Ekran Görüntüleri (Screenshots)

Projeden ve arayüzden bazı görseller:

<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20114104.png" width="45%" />
  <img src="photos/Ekran%20görüntüsü%202026-05-24%20114228.png" width="45%" />
</p>

<p align="center">
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20173230.png" width="45%" />
  <img src="photos/Ekran%20görüntüsü%202026-06-01%20184943.png" width="45%" />
</p>

<details>
<summary><strong>Daha Fazla Görsel Göster</strong></summary>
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

## 🚀 Kurulum (Setup)

1. Projeyi bilgisayarınıza klonlayın:
   ```bash
   git clone https://github.com/Sabioxy/Hate-Speech-Detection-withUnrealEngine.git
   ```
2. Gerekli kütüphaneleri yükleyin.
3. API anahtarlarınızı (GROQ, ELEVENLABS, GEMINI) çevresel değişkenler (environment variables) olarak sisteme tanıtın.
4. Çekirdek sistemi başlatmak için `backend/main.py` veya `backend/sunum.py` dosyasını çalıştırın.

## 🛠 Kullanılan Teknolojiler
- Python, PyTorch, Transformers (HuggingFace)
- Faster Whisper, ElevenLabs, Groq / Gemini
- PythonOSC, SoundDevice
- CustomTkinter / Electron
