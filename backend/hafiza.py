import sqlite3
import uuid
from datetime import datetime

DB_NAME = "pasa_hafiza.db"

def init_db():
    """Veritabanını ve tabloları oluşturur (Eğer yoksa)"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    
    # Sohbetler Tablosu (Sol menüdeki başlıklar için)
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    
    # Mesajlar Tablosu (Groq'un hafızası için)
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id TEXT,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (chat_id) REFERENCES chats (id)
    )
    ''')
    conn.commit()
    conn.close()

def yeni_sohbet_olustur(title="Yeni Sohbet"):
    """Yeni bir sohbet oturumu açar ve ID'sini döndürür"""
    chat_id = str(uuid.uuid4())
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('INSERT INTO chats (id, title) VALUES (?, ?)', (chat_id, title))
    conn.commit()
    conn.close()
    return chat_id

def mesaji_kaydet(chat_id, role, content):
    """Kullanıcı veya Paşa'nın mesajını kaydeder"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('INSERT INTO messages (chat_id, role, content) VALUES (?, ?, ?)', (chat_id, role, content))
    conn.commit()
    conn.close()

def sohbet_gecmisini_getir(chat_id):
    """Groq API'nin anlayacağı formatta eski mesajları çeker"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at ASC', (chat_id,))
    rows = cursor.fetchall()
    conn.close()
    
    # Groq'un [ {"role": "user", "content": "..."}, ... ] formatına dönüştürüyoruz
    history = [{"role": row[0], "content": row[1]} for row in rows]
    return history

def baslik_guncelle(chat_id, yeni_baslik):
    """İlk mesaj gelince sohbetin başlığını günceller"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    # Başlık çok uzunsa 30 karakterde kesip üç nokta koyalım
    kisa_baslik = yeni_baslik[:30] + "..." if len(yeni_baslik) > 30 else yeni_baslik
    cursor.execute('UPDATE chats SET title = ? WHERE id = ?', (kisa_baslik, chat_id))
    conn.commit()
    conn.close()    

# Dosya ilk kez çalıştırıldığında veritabanını kur
if __name__ == "__main__":
    init_db()
    print("✅ Yerel veritabanı (SQLite) başarıyla kuruldu ve hazır!")