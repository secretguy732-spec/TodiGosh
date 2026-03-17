# 🎮 GOSH — Game Marketplace Platform
**Creator: Andika Saputra | todigosh@gmail.com**

---

## 📁 Struktur File

```
gosh/
├── app.py                    ← Entry point Flask (jalankan ini)
├── config.py                 ← Konfigurasi (Supabase, Midtrans, dll)
├── models.py                 ← Database models (8 tabel)
├── supabase_storage.py       ← Helper Supabase Storage
├── requirements.txt          ← Python dependencies
├── .env.example              ← Template environment variables
│
├── routes/
│   ├── auth.py               ← Register, Login, Logout
│   ├── games.py              ← Upload, List, Download, Rate, Comment
│   ├── payment.py            ← Midtrans Snap API
│   └── other.py              ← Redeem, Library, Wishlist, Admin
│
├── templates/
│   ├── base.html             ← Layout utama (navbar + sidebar)
│   ├── index.html            ← Halaman toko
│   ├── game_detail.html      ← Detail game
│   ├── upload.html           ← Upload game
│   ├── library.html          ← Perpustakaan user
│   ├── profile.html          ← Profil + redeem generator
│   └── sale.html             ← Halaman sale
│
└── static/
    ├── css/style.css         ← Full UI (Steam-like dark theme)
    └── js/app.js             ← Semua logika frontend
```

---

## 🚀 CARA INSTALL & JALANKAN

### 1. Install Python dependencies
```bash
pip install -r requirements.txt
```

### 2. Setup Supabase Storage (GRATIS)
1. Daftar di https://supabase.com
2. Buat project baru
3. Buka **Storage** → Create bucket: `games` → Set ke **Public**
4. Buka **Settings → API** → Salin:
   - Project URL
   - `anon public` key
   - `service_role` key
5. Edit `config.py`:
```python
SUPABASE_URL     = 'https://xxxxx.supabase.co'
SUPABASE_KEY     = 'eyJhbGc...'   # anon key
SUPABASE_SERVICE = 'eyJhbGc...'   # service role key
SUPABASE_BUCKET  = 'games'
```

### 3. Setup Midtrans (Sandbox = GRATIS untuk testing)
1. Daftar di https://dashboard.midtrans.com
2. **Settings → Access Keys** → Salin Server Key & Client Key
3. Edit `config.py`:
```python
MIDTRANS_SERVER_KEY    = 'SB-Mid-server-xxxxx'
MIDTRANS_CLIENT_KEY    = 'SB-Mid-client-xxxxx'
MIDTRANS_IS_PRODUCTION = False  # True saat production
```
4. **Settings → Payment Notification URL**:
   ```
   https://yourdomain.com/api/payment/notification
   ```

### 4. Jalankan!
```bash
python app.py
```
Buka: **http://localhost:5000**

---

## 🗄️ Database (SQLite - otomatis)

| Tabel         | Isi                                      |
|---------------|------------------------------------------|
| users         | Akun, password hash, is_pro              |
| games         | Data game, path file di Supabase         |
| library       | Kepemilikan game per user                |
| redeem_codes  | Kode redeem unik sekali pakai            |
| transactions  | Riwayat pembayaran Midtrans              |
| ratings       | Rating bintang per game                  |
| comments      | Komentar review                          |
| wishlists     | Wishlist per user                        |

---

## 💳 Flow Pembayaran

```
Klik "Beli" / "Upgrade Pro"
    ↓
POST /api/payment/create → Midtrans Snap → dapat token
    ↓
window.snap.pay(token) → Popup Midtrans
    ↓
User bayar (GoPay/OVO/DANA/QRIS/VA Bank)
    ↓
Midtrans → POST /api/payment/notification (webhook)
    ↓
Flask verifikasi signature → update DB
    ↓
✅ Game masuk library / akun jadi Pro
```

---

## 🔥 Gosh Sale
- **Otomatis aktif** bulan **Maret (3)** dan **Agustus (8)**
- Diskon **65%** dari harga asli
- Banner muncul otomatis di halaman utama

---

## 🎁 Redeem Code
Format: `GOSH-XXXX-XXXX-XXXX`
1. Publisher: Profil → Generate Kode → bagikan ke teman
2. Penerima: Sidebar atau navbar → masukkan kode → game masuk library
3. Kode sekali pakai, tidak bisa digunakan ulang

---

## 🔐 Keamanan
- Password: **bcrypt hash** (Werkzeug)
- Session: server-side cookie
- Download: **Signed URL** 1 jam (hanya pemilik game)
- Upload: validasi ekstensi file (whitelist)
- Payment: verifikasi signature Midtrans SHA-512

---

## 🌐 Deploy Production

### Railway / Render (mudah, gratis tier)
```bash
# Tambah Procfile:
echo "web: python app.py" > Procfile
# Push ke GitHub → connect ke Railway/Render
```

### VPS (Ubuntu)
```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
# Setup nginx sebagai reverse proxy
```

---

## 📞 Kontak
- 📧 Email: todigosh@gmail.com  
- 📱 DANA: +62 857-1856-6532

*© 2025 Gosh — Dibuat dengan ❤️ oleh Andika Saputra*
