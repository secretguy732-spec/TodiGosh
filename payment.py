import hashlib, uuid
from datetime import datetime
from flask import Blueprint, request, jsonify, session, current_app
import requests as req, base64
from models import db, User, Game, Library, Transaction

payment_bp = Blueprint('payment', __name__)

def cur_user():
    uid = session.get('user_id')
    return User.query.get(uid) if uid else None

def snap_url():
    return ('https://app.midtrans.com' if current_app.config['MIDTRANS_IS_PRODUCTION']
            else 'https://app.sandbox.midtrans.com') + '/snap/v1/transactions'

def auth_header():
    k = current_app.config['MIDTRANS_SERVER_KEY'] + ':'
    return 'Basic ' + base64.b64encode(k.encode()).decode()

@payment_bp.route('/create', methods=['POST'])
def create():
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    d       = request.get_json()
    txtype  = d.get('type','game')
    game_id = d.get('game_id')

    if txtype == 'pro':
        amount    = current_app.config['PUBLISHER_PRO_PRICE_IDR']
        item_name = 'Gosh Publisher Pro'
        item_id   = 'publisher_pro'
    elif txtype == 'game':
        if not game_id: return jsonify({'error':'game_id diperlukan'}), 400
        g = Game.query.get_or_404(game_id)
        if g.price == 0: return jsonify({'error':'Game ini gratis'}), 400
        if Library.query.filter_by(user_id=u.id, game_id=game_id).first():
            return jsonify({'error':'Sudah dimiliki'}), 400
        sale   = datetime.utcnow().month in current_app.config['SALE_MONTHS']
        amount = int(g.price*(1-current_app.config['SALE_DISCOUNT'])) if sale else g.price
        item_name = g.title; item_id = f'game_{game_id}'
    else:
        return jsonify({'error':'type tidak valid'}), 400

    order_id = f'GOSH-{txtype.upper()}-{uuid.uuid4().hex[:10].upper()}'
    payload  = {
        'transaction_details': {'order_id':order_id,'gross_amount':amount},
        'customer_details':    {'first_name':u.username,'email':u.email},
        'item_details':        [{'id':item_id,'price':amount,'quantity':1,'name':item_name}],
        'enabled_payments':    ['gopay','shopeepay','dana','ovo','bca_va','bni_va','bri_va','qris'],
    }
    r = req.post(snap_url(), json=payload,
                 headers={'Authorization':auth_header(),'Content-Type':'application/json'}, timeout=20)
    if r.status_code not in (200,201):
        return jsonify({'error':f'Midtrans error: {r.text}'}), 500
    data  = r.json()
    token = data.get('token')
    tx = Transaction(order_id=order_id, user_id=u.id,
                     game_id=game_id if txtype=='game' else None,
                     amount=amount, type=txtype, midtrans_token=token)
    db.session.add(tx); db.session.commit()
    return jsonify({'token':token,'order_id':order_id,'amount':amount,
                    'client_key':current_app.config['MIDTRANS_CLIENT_KEY'],
                    'is_production':current_app.config['MIDTRANS_IS_PRODUCTION']})

@payment_bp.route('/notification', methods=['POST'])
def notification():
    d = request.get_json()
    order_id = d.get('order_id','')
    sig_input = order_id + d.get('status_code','') + d.get('gross_amount','0') + current_app.config['MIDTRANS_SERVER_KEY']
    if hashlib.sha512(sig_input.encode()).hexdigest() != d.get('signature_key',''):
        return jsonify({'error':'Invalid signature'}), 403
    tx = Transaction.query.filter_by(order_id=order_id).first()
    if not tx: return jsonify({'error':'Not found'}), 404
    status = d.get('transaction_status','')
    fraud  = d.get('fraud_status','')
    if status in ('capture','settlement') and fraud in ('accept',''):
        tx.status = 'success'
        if tx.type == 'pro':
            tx.user.is_pro = True
        elif tx.type == 'game' and tx.game_id:
            if not Library.query.filter_by(user_id=tx.user_id, game_id=tx.game_id).first():
                db.session.add(Library(user_id=tx.user_id, game_id=tx.game_id))
    elif status in ('deny','expire','cancel'):
        tx.status = 'failed'
    db.session.commit()
    return jsonify({'status':'ok'})

@payment_bp.route('/status/<order_id>')
def status(order_id):
    u = cur_user()
    if not u: return jsonify({'error':'Login dulu'}), 401
    tx = Transaction.query.filter_by(order_id=order_id, user_id=u.id).first()
    if not tx: return jsonify({'error':'Tidak ditemukan'}), 404
    return jsonify({'status':tx.status,'order_id':order_id,'amount':tx.amount})
