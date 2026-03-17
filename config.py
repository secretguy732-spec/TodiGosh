import os
from datetime import timedelta

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'gosh-secret-2025')
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)
    SQLALCHEMY_DATABASE_URI = 'sqlite:///gosh.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── Supabase (isi setelah daftar di supabase.com) ──
    SUPABASE_URL     = os.environ.get('SUPABASE_URL',     'https://YOUR_PROJECT.supabase.co')
    SUPABASE_KEY     = os.environ.get('SUPABASE_KEY',     'YOUR_ANON_KEY')
    SUPABASE_SERVICE = os.environ.get('SUPABASE_SERVICE', 'YOUR_SERVICE_ROLE_KEY')
    SUPABASE_BUCKET  = os.environ.get('SUPABASE_BUCKET',  'games')

    # ── Midtrans (daftar di dashboard.midtrans.com) ──
    MIDTRANS_SERVER_KEY    = os.environ.get('MIDTRANS_SERVER_KEY', 'YOUR_SERVER_KEY')
    MIDTRANS_CLIENT_KEY    = os.environ.get('MIDTRANS_CLIENT_KEY', 'YOUR_CLIENT_KEY')
    MIDTRANS_IS_PRODUCTION = False

    # ── Batas upload & harga Pro ──
    FREE_UPLOAD_LIMIT       = 2
    PUBLISHER_PRO_PRICE_IDR = 37000
    ALLOWED_GAME_EXT        = {'exe','zip','apk','rar','7z','dmg'}
    ALLOWED_IMG_EXT         = {'png','jpg','jpeg','gif','webp'}
    MAX_CONTENT_LENGTH      = 4 * 1024 * 1024 * 1024   # 4 GB

    # ── Sale bulan Maret & Agustus ──
    SALE_MONTHS   = [3, 8]
    SALE_DISCOUNT = 0.65

    ADMIN_EMAIL = 'todigosh@gmail.com'
    ADMIN_DANA  = '+62 857-1856-6532'
