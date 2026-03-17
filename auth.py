from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User

auth_bp = Blueprint('auth', __name__)

def cur_user():
    uid = session.get('user_id')
    return User.query.get(uid) if uid else None

@auth_bp.route('/register', methods=['POST'])
def register():
    d = request.get_json()
    username = (d.get('username') or '').strip()
    email    = (d.get('email') or '').strip().lower()
    password = d.get('password') or ''
    if not username or not email or not password:
        return jsonify({'error': 'Semua kolom wajib diisi'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Password minimal 6 karakter'}), 400
    if '@' not in email:
        return jsonify({'error': 'Format email tidak valid'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email sudah digunakan'}), 409
    if User.query.filter_by(username=username).first():
        return jsonify({'error': 'Username sudah digunakan'}), 409
    u = User(username=username, email=email, password_hash=generate_password_hash(password))
    db.session.add(u)
    db.session.commit()
    session.permanent = True
    session['user_id'] = u.id
    return jsonify({'message': 'Akun berhasil dibuat!', 'user': u.to_dict()}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    d = request.get_json()
    email    = (d.get('email') or '').strip().lower()
    password = d.get('password') or ''
    if not email or not password:
        return jsonify({'error': 'Email dan password wajib diisi'}), 400
    u = User.query.filter_by(email=email).first()
    if not u or not check_password_hash(u.password_hash, password):
        return jsonify({'error': 'Email atau password salah'}), 401
    session.permanent = True
    session['user_id'] = u.id
    return jsonify({'message': 'Login berhasil!', 'user': u.to_dict()})

@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.pop('user_id', None)
    return jsonify({'message': 'Logout berhasil'})

@auth_bp.route('/me')
def me():
    u = cur_user()
    if not u: return jsonify({'error': 'Belum login'}), 401
    return jsonify({'user': u.to_dict()})
