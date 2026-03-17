import uuid
from datetime import datetime
from flask import Blueprint, request, jsonify, session, current_app, redirect
from models import db, User, Game, Library, Rating, Comment, Wishlist
from supabase_storage import upload_file, signed_url, public_url, delete_file

games_bp = Blueprint('games', __name__)

def cur_user():
    uid = session.get('user_id')
    return User.query.get(uid) if uid else None

def sale_active():
    return datetime.utcnow().month in current_app.config['SALE_MONTHS']

def allowed_game(fn):
    ext = fn.rsplit('.',1)[-1].lower() if '.' in fn else ''
    return ext in current_app.config['ALLOWED_GAME_EXT'], ext

def allowed_img(fn):
    ext = fn.rsplit('.',1)[-1].lower() if '.' in fn else ''
    return ext in current_app.config['ALLOWED_IMG_EXT']

@games_bp.route('/')
def list_games():
    platform = request.args.get('platform','all')
    genre    = request.args.get('genre','all')
    q        = request.args.get('q','').strip()
    sort     = request.args.get('sort','new')
    page     = max(1, int(request.args.get('page',1)))
    per_page = min(40, int(request.args.get('per_page',20)))

    qry = Game.query.filter_by(is_published=True)
    if platform in ('pc','mobile'): qry = qry.filter_by(platform=platform)
    if genre != 'all':              qry = qry.filter_by(genre=genre)
    if q:                           qry = qry.filter(Game.title.ilike(f'%{q}%') | Game.description.ilike(f'%{q}%'))

    order_map = {'popular': Game.downloads.desc(), 'price_asc': Game.price.asc(),
                 'price_desc': Game.price.desc(), 'rating': Game.rating_avg.desc()}
    qry = qry.order_by(order_map.get(sort, Game.created_at.desc()))

    pg   = qry.paginate(page=page, per_page=per_page, error_out=False)
    sale = sale_active()
    disc = current_app.config['SALE_DISCOUNT']
    return jsonify({'games':[g.to_dict(sale,disc) for g in pg.items],
                    'total':pg.total,'pages':pg.pages,'page':page,'sale_active':sale})

@games_bp.route('/<int:gid>')
def detail(gid):
    g    = Game.query.get_or_404(gid)
    sale = sale_active()
    d    = g.to_dict(sale, current_app.config['SALE_DISCOUNT'])
    d['thumbnail_url'] = public_url(g.thumbnail_path) if g.thumbnail_path else ''
    d['comments'] = [{'id':c.id,'user':c.user.username,'content':c.content,
                       'created_at':c.created_at.isoformat()} for c in g.comments[-30:]]
    return jsonify(d)

@games_bp.route('/<int:gid>/thumbnail')
def thumbnail(gid):
    g = Game.query.get_or_404(gid)
    if g.thumbnail_path: return redirect(public_url(g.thumbnail_path))
    return '', 204

@games_bp.route('/upload', methods=['POST'])
def upload():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    if not u.is_pro and u.upload_count >= current_app.config['FREE_UPLOAD_LIMIT']:
        return jsonify({'error':'Kuota upload gratis habis. Upgrade ke Pro!'}), 403

    title    = (request.form.get('title') or '').strip()
    desc     = request.form.get('description','')
    genre    = request.form.get('genre','other')
    platform = request.form.get('platform','pc')
    price    = int(request.form.get('price',0) or 0)
    if not title: return jsonify({'error':'Nama game wajib diisi'}), 400
    if platform not in ('pc','mobile'): return jsonify({'error':'Platform tidak valid'}), 400

    if 'game_file' not in request.files: return jsonify({'error':'File game wajib diupload'}), 400
    gf = request.files['game_file']
    ok, ext = allowed_game(gf.filename)
    if not ok: return jsonify({'error':'Format file tidak diizinkan'}), 400
    if platform == 'mobile' and ext != 'apk': return jsonify({'error':'Mobile harus .apk'}), 400
    if platform == 'pc' and ext not in ('exe','zip','rar','7z','dmg'):
        return jsonify({'error':'PC harus .exe/.zip/.rar/.7z'}), 400

    uid_str   = uuid.uuid4().hex[:12]
    file_data = gf.read()
    file_size = len(file_data)
    game_path = f'games/{uid_str}/game.{ext}'

    ctypes = {'zip':'application/zip','rar':'application/x-rar-compressed',
              '7z':'application/x-7z-compressed','exe':'application/octet-stream',
              'apk':'application/vnd.android.package-archive','dmg':'application/x-apple-diskimage'}
    upload_file(file_data, game_path, ctypes.get(ext,'application/octet-stream'))

    thumb_path = ''
    if 'thumbnail' in request.files and request.files['thumbnail'].filename:
        tf = request.files['thumbnail']
        if allowed_img(tf.filename):
            te = tf.filename.rsplit('.',1)[-1].lower()
            thumb_path = f'thumbnails/{uid_str}/thumb.{te}'
            upload_file(tf.read(), thumb_path, f'image/{te}')

    g = Game(title=title, description=desc, genre=genre, platform=platform, price=price,
             thumbnail_path=thumb_path, file_path=game_path, file_size=file_size,
             file_ext=ext, publisher_id=u.id)
    db.session.add(g)
    u.upload_count += 1
    db.session.commit()
    return jsonify({'message':f'"{title}" berhasil dipublish!', 'game':g.to_dict()}), 201

@games_bp.route('/<int:gid>/download')
def download(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    g = Game.query.get_or_404(gid)
    if g.price > 0:
        if not Library.query.filter_by(user_id=u.id, game_id=gid).first():
            return jsonify({'error':'Kamu belum memiliki game ini'}), 403
    try:
        url = signed_url(g.file_path, 3600)
    except Exception as e:
        return jsonify({'error':str(e)}), 500
    g.downloads += 1
    db.session.commit()
    return jsonify({'download_url':url,'filename':f'{g.title}.{g.file_ext}'})

@games_bp.route('/<int:gid>/rate', methods=['POST'])
def rate(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    score = int(request.get_json().get('score',0))
    if not 1 <= score <= 5: return jsonify({'error':'Rating 1–5'}), 400
    g = Game.query.get_or_404(gid)
    ex = Rating.query.filter_by(game_id=gid, user_id=u.id).first()
    if ex: ex.score = score
    else:  db.session.add(Rating(game_id=gid, user_id=u.id, score=score))
    db.session.flush()
    all_r = Rating.query.filter_by(game_id=gid).all()
    g.rating_avg   = sum(r.score for r in all_r) / len(all_r)
    g.rating_count = len(all_r)
    db.session.commit()
    return jsonify({'avg':round(g.rating_avg,1),'count':g.rating_count})

@games_bp.route('/<int:gid>/comment', methods=['POST'])
def comment(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    content = (request.get_json().get('content') or '').strip()
    if not content: return jsonify({'error':'Komentar kosong'}), 400
    c = Comment(game_id=gid, user_id=u.id, content=content[:500])
    db.session.add(c)
    db.session.commit()
    return jsonify({'id':c.id,'user':u.username,'content':c.content,
                    'created_at':c.created_at.isoformat()}), 201

@games_bp.route('/<int:gid>/wishlist', methods=['POST','DELETE'])
def wishlist(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    Game.query.get_or_404(gid)
    ex = Wishlist.query.filter_by(user_id=u.id, game_id=gid).first()
    if request.method == 'POST':
        if not ex: db.session.add(Wishlist(user_id=u.id, game_id=gid)); db.session.commit()
        return jsonify({'message':'Ditambahkan ke wishlist'})
    if ex: db.session.delete(ex); db.session.commit()
    return jsonify({'message':'Dihapus dari wishlist'})

@games_bp.route('/my/uploads')
def my_uploads():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    games = Game.query.filter_by(publisher_id=u.id).order_by(Game.created_at.desc()).all()
    return jsonify({'games':[g.to_dict() for g in games]})

@games_bp.route('/<int:gid>', methods=['DELETE'])
def delete(gid):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    g = Game.query.get_or_404(gid)
    if g.publisher_id != u.id and not u.is_admin:
        return jsonify({'error':'Tidak punya izin'}), 403
    if g.file_path:      delete_file(g.file_path)
    if g.thumbnail_path: delete_file(g.thumbnail_path)
    db.session.delete(g); db.session.commit()
    return jsonify({'message':'Game dihapus'})
