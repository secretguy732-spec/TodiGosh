from flask import Flask, render_template, send_from_directory
from flask_cors import CORS
from config import Config
from models import db, init_db
from routes.auth import auth_bp
from routes.games import games_bp
from routes.payment import payment_bp
from routes.other import redeem_bp, library_bp, admin_bp

app = Flask(__name__)
app.config.from_object(Config)
CORS(app, supports_credentials=True)
db.init_app(app)

app.register_blueprint(auth_bp,    url_prefix='/api/auth')
app.register_blueprint(games_bp,   url_prefix='/api/games')
app.register_blueprint(payment_bp, url_prefix='/api/payment')
app.register_blueprint(redeem_bp,  url_prefix='/api/redeem')
app.register_blueprint(library_bp, url_prefix='/api/library')
app.register_blueprint(admin_bp,   url_prefix='/api/admin')

@app.route('/')
def index():    return render_template('index.html')

@app.route('/game/<int:game_id>')
def game_detail(game_id): return render_template('game_detail.html', game_id=game_id)

@app.route('/library')
def library():  return render_template('library.html')

@app.route('/upload')
def upload():   return render_template('upload.html')

@app.route('/profile')
def profile():  return render_template('profile.html')

@app.route('/sale')
def sale():     return render_template('sale.html')

@app.route('/api/health')
def health():
    from flask import jsonify
    return jsonify({'status':'ok','app':'Gosh'})

with app.app_context():
    init_db(app)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
