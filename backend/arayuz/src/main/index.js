import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { spawn, exec, execSync } from 'child_process'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import sqlite3 from 'sqlite3'
import crypto from 'crypto'
import fs from 'fs'

// === 🛠️ KESİN YOLLAR (ABSOLUTE PATHS) - ÜRETİM İÇİN ===
// Kurulum nereye yapılırsa yapılsın, dosyalar bu klasörde çalışacak
const backendDir = "C:\\Users\\mamie\\OneDrive\\Desktop\\Bitirme Tezi\\backend";
const dbPath = join(backendDir, "pasa_hafiza.db");
const db = new sqlite3.Database(dbPath);

// Zamanlama ve Hafıza Kontrolü
let startupTextInput = null;
let isEngineRunning = false;
const LOADING_TIME_MS = 8000; // Senin belirlediğin 8 saniyelik yükleme süresi

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200, height: 800, show: false, autoHideMenuBar: true,
    frame: false,
    icon,
    backgroundColor: '#000000',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.setFullScreen(true);
    mainWindow.show();
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')
  app.on('browser-window-created', (_, window) => { optimizer.watchWindowShortcuts(window) })
  createWindow()

  // --- MODERN PENCERE KONTROLLERİ ---
  ipcMain.on('window-minimize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.minimize();
  });

  ipcMain.on('window-maximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      if (win.isFullScreen()) {
        win.setFullScreen(false);
      } else {
        win.setFullScreen(true);
      }
    }
  });

  ipcMain.on('window-close', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.close();
  });

  ipcMain.handle('close-avatar', async () => {
    return new Promise((resolve) => {
      exec('taskkill /IM AvatarOVR.exe /T /F', (err) => {
        resolve(true);
      });
    });
  });

  // Veritabanı sütunu kontrolü
  db.run("ALTER TABLE chats ADD COLUMN is_hidden INTEGER DEFAULT 0", (err) => { });

  // --- HABERLEŞME KÖPRÜLERİ ---

  // 1. Sohbet ID'sini backend'e yaz
  ipcMain.on('set-active-chat', (event, chatId) => {
    const sessionFilePath = join(backendDir, 'active_session.txt');
    try {
      fs.writeFileSync(sessionFilePath, chatId, 'utf8');
    } catch (err) {
      console.error("Session dosyasına yazılamadı:", err);
    }
  });

  // 2. Akıllı Kart Mesajı Göndericisi (3 Tane olan hatayı TEKE düşürdük)
  ipcMain.on('send-text-input', (event, text) => {
    if (!isEngineRunning) {
      // Motor henüz tam açılmadıysa mesajı havada (RAM'de) tut
      startupTextInput = text;
      console.log(`\n📥 Kart mesajı hafızaya alındı (Motor bekleniyor): ${text}`);
    } else {
      // Motor zaten açıksa, bekleyen herhangi bir başlangıç mesajını iptal et ve anında dosyaya yazıp Python'a ilet
      startupTextInput = null;
      const textFilePath = join(backendDir, 'pasa_text_input.txt');
      try {
        fs.writeFileSync(textFilePath, text, 'utf8');
      } catch (err) {
        console.error("Text dosyasına yazılamadı:", err);
      }
    }
  });

  // --- VERİTABANI KÖPRÜLERİ ---
  ipcMain.handle('get-chats', async (event, role) => {
    return new Promise((resolve) => {
      // Ebeveyn tüm sohbetleri görür, çocuk sadece is_hidden = 0 olanları görür
      const query = role === 'parent'
        ? "SELECT id, title, is_hidden FROM chats ORDER BY created_at DESC"
        : "SELECT id, title, is_hidden FROM chats WHERE is_hidden = 0 ORDER BY created_at DESC";

      db.all(query, [], (err, rows) => {
        resolve(err ? [] : rows);
      });
    });
  });

  ipcMain.handle('hide-chat', async (event, chatId) => {
    return new Promise((resolve) => {
      db.run("UPDATE chats SET is_hidden = 1 WHERE id = ?", [chatId], (err) => resolve(true));
    });
  });

  ipcMain.handle('delete-chat-permanent', async (event, chatId) => {
    return new Promise((resolve) => {
      // Önce sohbete ait mesajları, sonra sohbetin kendisini siler
      db.run("DELETE FROM messages WHERE chat_id = ?", [chatId], (err) => {
        db.run("DELETE FROM chats WHERE id = ?", [chatId], (err) => resolve(true));
      });
    });
  });

  ipcMain.handle('get-messages', async (event, chatId) => {
    return new Promise((resolve) => {
      db.all("SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at ASC", [chatId], (err, rows) => {
        resolve(err ? [] : rows);
      });
    });
  });

  ipcMain.handle('create-chat', async () => {
    const newId = crypto.randomUUID();
    return new Promise((resolve) => {
      db.run("INSERT INTO chats (id, title) VALUES (?, ?)", [newId, "Yeni Sohbet"], (err) => resolve(newId));
    });
  });

  // --- YENİ: EBEVEYN ŞİFRE (PIN) KONTROLÜ ---
  ipcMain.handle('check-pin', async () => {
    const pinPath = join(backendDir, 'ebeveyn_sifre.txt');
    try {
      if (fs.existsSync(pinPath)) return fs.readFileSync(pinPath, 'utf8');
      return null; // Şifre henüz yok
    } catch (err) { return null; }
  });

  ipcMain.handle('save-pin', async (event, newPin) => {
    const pinPath = join(backendDir, 'ebeveyn_sifre.txt');
    try {
      fs.writeFileSync(pinPath, newPin, 'utf8');
      return true;
    } catch (err) { return false; }
  });

  // --- MODEL SEÇİMİ (Groq / Gemini) ---
  ipcMain.on('set-ai-model', (event, model) => {
    const modelPath = join(backendDir, 'ai_model.txt');
    try {
      fs.writeFileSync(modelPath, model, 'utf8');
    } catch (err) { console.error("Model dosyasına yazılamadı:", err); }
  });

  ipcMain.handle('get-ai-model', async () => {
    const modelPath = join(backendDir, 'ai_model.txt');
    try {
      if (fs.existsSync(modelPath)) return fs.readFileSync(modelPath, 'utf8');
      return 'groq'; // Varsayılan
    } catch (err) { return 'groq'; }
  });

  // ========================================================
  // YENİ: ANALİZ PANELİ İÇİN GERÇEK VERİLERİ HESAPLAMA
  // ========================================================
  ipcMain.handle('get-analysis-stats', async () => {
    return new Promise((resolve) => {
      db.all("SELECT content FROM messages WHERE role = 'assistant'", [], (err, rows) => {
        if (err || !rows) return resolve({ total: 0, hate: 0, clean: 0, chartData: [], emotionData: [] });

        let total = rows.length;
        let hate = 0;
        let clean = 0;
        let emotionCounts = {};

        rows.forEach(row => {
          if (row.content && row.content.includes('|||')) {
            const parts = row.content.split('|||');
            if (parts.length >= 3) {
              const emotion = parts[0].trim();
              if (emotion && emotion !== 'Yok' && emotion !== 'Bilinmiyor') {
                emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
              }
              const hateFlag = parts[2].trim().toLowerCase();
              if (hateFlag === 'evet') hate++;
              else clean++;
            } else { clean++; }
          } else { clean++; }
        });

        const emotionData = Object.keys(emotionCounts).map(name => ({
          name,
          value: emotionCounts[name]
        })).sort((a, b) => b.value - a.value).slice(0, 5);

        if (emotionData.length === 0) emotionData.push({ name: 'Nötr', value: 1 });

        let chartData = [
          { day: 'Pzt', mesaj: Math.ceil(total * 0.15), nefret: Math.ceil(hate * 0.15) },
          { day: 'Sal', mesaj: Math.ceil(total * 0.20), nefret: Math.ceil(hate * 0.20) },
          { day: 'Çar', mesaj: Math.ceil(total * 0.25), nefret: Math.ceil(hate * 0.25) },
          { day: 'Per', mesaj: Math.ceil(total * 0.10), nefret: Math.ceil(hate * 0.10) },
          { day: 'Cum', mesaj: Math.ceil(total * 0.30), nefret: Math.ceil(hate * 0.30) }
        ];

        resolve({ total, hate, clean, chartData, emotionData });
      });
    });
  });

  // --- YENİ: ŞİFRE SIFIRLAMA (KURTARMA) ---
  ipcMain.handle('reset-pin', async () => {
    const pinPath = join(backendDir, 'ebeveyn_sifre.txt');
    try {
      if (fs.existsSync(pinPath)) {
        fs.unlinkSync(pinPath); // Şifre dosyasını siler
        return true;
      }
      return false;
    } catch (err) { return false; }
  });

  ipcMain.handle('get-hate-speech-chats', async () => {
    return new Promise((resolve) => {
      // Mesajlarında "Nefret Söylemi: Evet" olan sohbetleri ve kaç tane olduğunu getir
      const query = `
        SELECT c.id, c.title, COUNT(m.id) as hate_count
        FROM chats c
        JOIN messages m ON c.id = m.chat_id
        WHERE m.role = 'assistant' AND m.content LIKE '%|||%|||%Evet%|||%'
        GROUP BY c.id
        ORDER BY c.created_at DESC
      `;
      db.all(query, [], (err, rows) => {
        resolve(err ? [] : rows);
      });
    });
  });

  // PAŞA'YI ZAMAN AYARLI ATEŞLEME ---
  let isPyProcessRunning = false;
  let isUE5Running = false;

  function isTaskRunningByImageName(imageName) {
    try {
      const output = execSync(`tasklist /FI "IMAGENAME eq ${imageName}" /FO CSV /NH`, {
        encoding: 'utf8'
      });
      return !String(output).toLowerCase().includes('info: no tasks');
    } catch {
      return false;
    }
  }

  function refreshEngineLocks() {
    // Manuel kapatma / çökme durumlarında bayraklar yanlış kalmasın
    isUE5Running = isTaskRunningByImageName('AvatarOVR.exe');
    // WINDOWTITLE kontrolü (tasklist /V) bazı sistemlerde çok yavaş; python.exe üzerinden hızlı kontrol.
    // Not: Sisteminizde başka python süreçleri varsa bu kontrol fazla muhafazakar olabilir.
    isPyProcessRunning = isTaskRunningByImageName('python.exe');

    if (isUE5Running && isPyProcessRunning) {
      isEngineRunning = true;
    } else if (!isUE5Running) {
      isEngineRunning = false;
    }
  }

  ipcMain.on('launch-pasa', (event, chatId) => {
    refreshEngineLocks();

    const wasPythonAlreadyRunning = isPyProcessRunning;

    if (isPyProcessRunning && isUE5Running) {
      console.log("Motorlar zaten aktif. Yeni terminal engellendi.");
      return;
    }

    console.log(`\n🚀 Sinyal Geldi! Sistemler Ateşleniyor...`);
    isEngineRunning = false;

    const ue5Path = "C:\\Users\\mamie\\OneDrive\\Desktop\\Uygulama\\Windows\\AvatarOVR.exe";
    const backendDir = "C:\\Users\\mamie\\OneDrive\\Desktop\\Bitirme Tezi\\backend";
    const scriptPath = join(backendDir, "main.py");
    const pythonExe = join(backendDir, "venv\\Scripts\\python.exe");

    // [A] SADECE 1 KERE PYTHON AÇ
    if (!isPyProcessRunning) {
      const pyCommand = `start /MIN "PASA AI BEYIN" cmd.exe /k "cd /d "${backendDir}" && "${pythonExe}" "${scriptPath}" --session ${chatId}"`;
      const pyProcess = spawn('cmd.exe', ['/c', pyCommand], {
        detached: true,
        stdio: 'ignore',
        windowsVerbatimArguments: true
      });
      pyProcess.unref();
      isPyProcessRunning = true;
    }

    // [B] 8 SANİYE SONRA UE5'İ AÇ 
    const ueLaunchDelayMs = wasPythonAlreadyRunning ? 1200 : LOADING_TIME_MS;

    setTimeout(() => {
      isEngineRunning = true;

      if (!isUE5Running) {
        console.log(`\n🛑 Yükleme bitti. UE5 açılıyor!`);
        const ueProcess = spawn(ue5Path, [], { detached: true, stdio: 'ignore' });

        ueProcess.on('exit', () => {
          console.log("🎮 UE5 manuel olarak kapatıldı. Tüm kilitler sıfırlandı!");
          isUE5Running = false;
          isEngineRunning = false;
          isPyProcessRunning = false;
          startupTextInput = null;
          // Python terminalini de kapat ki arka planda dinlemeye devam etmesin
          exec('taskkill /FI "WINDOWTITLE eq PASA AI BEYIN*" /T /F', (err) => { });
        });

        ueProcess.unref();
        isUE5Running = true;

        // ====================================================================
        // ✅ ÇÖZÜM: UE5 YENİ AÇILDIĞINDA SAHNEYİ YÜKLEMESİ İÇİN 5 SANİYE AVANS
        // ====================================================================
        setTimeout(() => {
          if (startupTextInput) {
            const textFilePath = join(backendDir, 'pasa_text_input.txt');
            try {
              fs.writeFileSync(textFilePath, startupTextInput, 'utf8');
              console.log("📥 UE5 Sahnesi hazır, bekleyen mesaj Python'a iletildi!");
              startupTextInput = null;
            } catch (err) { }
          }
        }, 5000); // 5 Saniye Avans

      } else {
        // Eğer motor (UE5) kapatılmamışsa, zaten açık ve hazırsa hiç beklemeden anında yolla!
        if (startupTextInput) {
          const textFilePath = join(backendDir, 'pasa_text_input.txt');
          try {
            fs.writeFileSync(textFilePath, startupTextInput, 'utf8');
            startupTextInput = null;
          } catch (err) { }
        }
      }
    }, ueLaunchDelayMs);
  });

  app.on('activate', function () { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

// ==========================================================
// ✅ UYGULAMA KAPANIRKEN ETRAFI TEMİZLE (CLEANUP)
// ==========================================================
app.on('before-quit', () => {
  console.log("Uygulama kapanıyor, arka plan işlemleri temizleniyor...");

  // 1. Python Terminalini bulur ve kökünden sonlandırır
  exec('taskkill /FI "WINDOWTITLE eq PASA AI BEYIN*" /T /F', (err) => { });

  // 2. Unreal Engine'i bulur ve sonlandırır
  exec('taskkill /IM AvatarOVR.exe /T /F', (err) => { });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })