from flask import Blueprint, request, jsonify, session
from datetime import datetime
from models import db, User, Game, Library, RedeemCode, Wishlist

redeem_bp  = Blueprint('redeem',  __name__)
library_bp = Blueprint('library', __name__)
admin_bp   = Blueprint('admin',   __name__)

def cur_user():
    uid = session.get('user_id')
    return User.query.get(uid) if uid else None

# ─── REDEEM ───────────────────────────────────────────────────────
@redeem_bp.route('/generate', methods=['POST'])
def generate():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    d = request.get_json()
    g = Game.query.get_or_404(d.get('game_id'))
    if g.publisher_id != u.id and not u.is_admin:
        return jsonify({'error':'Bukan game kamu'}), 403
    count  = min(int(d.get('count',1)), 20)
    codes  = []
    for _ in range(count):
        c = RedeemCode.generate()
        while RedeemCode.query.filter_by(code=c).first(): c = RedeemCode.generate()
        rc = RedeemCode(code=c, game_id=g.id)
        db.session.add(rc); codes.append(c)
    db.session.commit()
    return jsonify({'codes':codes,'game':g.title}), 201

@redeem_bp.route('/use', methods=['POST'])
def use():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    code = (request.get_json().get('code') or '').strip().upper()
    if not code: return jsonify({'error':'Masukkan kode'}), 400
    rc = RedeemCode.query.filter_by(code=code).first()
    if not rc:      return jsonify({'error':'Kode tidak valid'}), 404
    if rc.is_used:  return jsonify({'error':'Kode sudah digunakan'}), 409
    if Library.query.filter_by(user_id=u.id, game_id=rc.game_id).first():
        return jsonify({'error':'Sudah memiliki game ini'}), 400
    rc.is_used = True; rc.used_by = u.id; rc.used_at = datetime.utcnow()
    db.session.add(Library(user_id=u.id, game_id=rc.game_id))
    db.session.commit()
    return jsonify({'message':f'"{rc.game.title}" berhasil di-redeem!','game':rc.game.to_dict()})

@redeem_bp.route('/my-codes/<int:gid>')
def my_codes(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    g = Game.query.get_or_404(gid)
    if g.publisher_id != u.id and not u.is_admin: return jsonify({'error':'Bukan game kamu'}), 403
    codes = RedeemCode.query.filter_by(game_id=gid).all()
    return jsonify({'codes':[{'code':c.code,'is_used':c.is_used,
                               'used_at':c.used_at.isoformat() if c.used_at else None} for c in codes]})

# ─── LIBRARY ──────────────────────────────────────────────────────
@library_bp.route('/')
def my_library():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    from supabase_storage import public_url
    entries = Library.query.filter_by(user_id=u.id).order_by(Library.acquired_at.desc()).all()
    result  = []
    for e in entries:
        d = e.game.to_dict()
        d['thumbnail_url'] = public_url(e.game.thumbnail_path) if e.game.thumbnail_path else ''
        d['acquired_at']   = e.acquired_at.isoformat()
        result.append(d)
    return jsonify({'games':result,'total':len(result)})

@library_bp.route('/claim-free/<int:gid>', methods=['POST'])
def claim_free(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    g = Game.query.get_or_404(gid)
    if g.price != 0: return jsonify({'error':'Game ini berbayar'}), 400
    if Library.query.filter_by(user_id=u.id, game_id=gid).first():
        return jsonify({'message':'Sudah di perpustakaan kamu'})
    db.session.add(Library(user_id=u.id, game_id=gid)); db.session.commit()
    return jsonify({'message':f'"{g.title}" ditambahkan!'})

@library_bp.route('/owns/<int:gid>')
def owns(gid):
    u = cur_user()
    if not u: return jsonify({'owns':False})
    return jsonify({'owns': bool(Library.query.filter_by(user_id=u.id, game_id=gid).first())})

@library_bp.route('/wishlist')
def wishlist():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    from supabase_storage import public_url
    items = Wishlist.query.filter_by(user_id=u.id).all()
    result = []
    for w in items:
        d = w.game.to_dict()
        d['thumbnail_url'] = public_url(w.game.thumbnail_path) if w.game.thumbnail_path else ''
        result.append(d)
    return jsonify({'games':result})

# ─── ADMIN ────────────────────────────────────────────────────────
@admin_bp.route('/stats')
def stats():
    u = cur_user()
    if not u or not u.is_admin: return jsonify({'error':'Admin only'}), 403
    from models import Transaction
    return jsonify({
        'total_users':  User.query.count(),
        'total_games':  Game.query.count(),
        'total_revenue': db.session.query(db.func.sum(Transaction.amount)).filter_by(status='success').scalar() or 0,
        'total_downloads': db.session.query(db.func.sum(Game.downloads)).scalar() or 0,
    })
