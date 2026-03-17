from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import secrets, string

db = SQLAlchemy()

class User(db.Model):
    __tablename__ = 'users'
    id            = db.Column(db.Integer, primary_key=True)
    username      = db.Column(db.String(64), unique=True, nullable=False)
    email         = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    is_pro        = db.Column(db.Boolean, default=False)
    upload_count  = db.Column(db.Integer, default=0)
    is_admin      = db.Column(db.Boolean, default=False)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {'id':self.id,'username':self.username,'email':self.email,
                'is_pro':self.is_pro,'upload_count':self.upload_count,
                'is_admin':self.is_admin,'created_at':self.created_at.isoformat()}

class Game(db.Model):
    __tablename__ = 'games'
    id             = db.Column(db.Integer, primary_key=True)
    title          = db.Column(db.String(200), nullable=False)
    description    = db.Column(db.Text, default='')
    genre          = db.Column(db.String(50), default='other')
    platform       = db.Column(db.String(10), nullable=False)   # pc | mobile
    price          = db.Column(db.Integer, default=0)
    thumbnail_path = db.Column(db.String(500), default='')
    file_path      = db.Column(db.String(500), default='')
    file_size      = db.Column(db.BigInteger, default=0)
    file_ext       = db.Column(db.String(10), default='')
    publisher_id   = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    downloads      = db.Column(db.Integer, default=0)
    rating_avg     = db.Column(db.Float, default=0.0)
    rating_count   = db.Column(db.Integer, default=0)
    is_published   = db.Column(db.Boolean, default=True)
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)

    publisher  = db.relationship('User', backref='games')
    ratings    = db.relationship('Rating', backref='game', lazy=True)
    comments   = db.relationship('Comment', backref='game', lazy=True)

    def file_size_display(self):
        b = self.file_size
        if b < 1024: return f'{b} B'
        elif b < 1024**2: return f'{b/1024:.1f} KB'
        elif b < 1024**3: return f'{b/1024**2:.1f} MB'
        else: return f'{b/1024**3:.2f} GB'

    def to_dict(self, sale=False, disc=0.65):
        d = {'id':self.id,'title':self.title,'description':self.description,
             'genre':self.genre,'platform':self.platform,'price':self.price,
             'thumbnail_path':self.thumbnail_path,'file_size':self.file_size,
             'file_size_display':self.file_size_display(),'file_ext':self.file_ext,
             'publisher':self.publisher.username,'publisher_id':self.publisher_id,
             'downloads':self.downloads,'rating_avg':round(self.rating_avg,1),
             'rating_count':self.rating_count,'created_at':self.created_at.isoformat()}
        d['sale_active'] = sale and self.price > 0
        d['sale_price']  = int(self.price*(1-disc)) if d['sale_active'] else self.price
        return d

class Library(db.Model):
    __tablename__ = 'library'
    id          = db.Column(db.Integer, primary_key=True)
    user_id     = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    game_id     = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=False)
    acquired_at = db.Column(db.DateTime, default=datetime.utcnow)
    game = db.relationship('Game')
    __table_args__ = (db.UniqueConstraint('user_id','game_id'),)

class RedeemCode(db.Model):
    __tablename__ = 'redeem_codes'
    id         = db.Column(db.Integer, primary_key=True)
    code       = db.Column(db.String(20), unique=True, nullable=False)
    game_id    = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=False)
    is_used    = db.Column(db.Boolean, default=False)
    used_by    = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    used_at    = db.Column(db.DateTime, nullable=True)
    game = db.relationship('Game')

    @staticmethod
    def generate():
        c = string.ascii_uppercase + string.digits
        p = lambda n: ''.join(secrets.choice(c) for _ in range(n))
        return f'GOSH-{p(4)}-{p(4)}-{p(4)}'

class Transaction(db.Model):
    __tablename__ = 'transactions'
    id             = db.Column(db.Integer, primary_key=True)
    order_id       = db.Column(db.String(100), unique=True, nullable=False)
    user_id        = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    game_id        = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=True)
    amount         = db.Column(db.Integer, nullable=False)
    type           = db.Column(db.String(20), default='game')
    status         = db.Column(db.String(20), default='pending')
    midtrans_token = db.Column(db.String(200), default='')
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship('User')
    game = db.relationship('Game')

class Rating(db.Model):
    __tablename__ = 'ratings'
    id      = db.Column(db.Integer, primary_key=True)
    game_id = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    score   = db.Column(db.Integer, nullable=False)
    __table_args__ = (db.UniqueConstraint('game_id','user_id'),)

class Comment(db.Model):
    __tablename__ = 'comments'
    id         = db.Column(db.Integer, primary_key=True)
    game_id    = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=False)
    user_id    = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    content    = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship('User')

class Wishlist(db.Model):
    __tablename__ = 'wishlists'
    id      = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    game_id = db.Column(db.Integer, db.ForeignKey('games.id'), nullable=False)
    game = db.relationship('Game')
    __table_args__ = (db.UniqueConstraint('user_id','game_id'),)

def init_db(app):
    with app.app_context():
        db.create_all()
