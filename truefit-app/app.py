from flask import Flask, send_from_directory, render_template
from flask_cors import CORS
import config
import os

from routes.upload_routes import upload_bp
from routes.measurement_routes import measurement_bp
from routes.recommendation_routes import recommendation_bp
from routes.tryon_routes import tryon_bp
from routes.sensor_routes import sensor_bp

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)

app.config['UPLOAD_FOLDER'] = config.UPLOAD_FOLDER
app.config['RESULTS_FOLDER'] = config.RESULTS_FOLDER
app.config['GARMENTS_FOLDER'] = config.GARMENTS_FOLDER

os.makedirs(config.UPLOAD_FOLDER, exist_ok=True)
os.makedirs(config.RESULTS_FOLDER, exist_ok=True)
os.makedirs(config.GARMENTS_FOLDER, exist_ok=True)

# Register API blueprints
app.register_blueprint(upload_bp)
app.register_blueprint(measurement_bp)
app.register_blueprint(recommendation_bp)
app.register_blueprint(tryon_bp)
app.register_blueprint(sensor_bp)

FRONTEND_DIR = os.path.abspath(r'C:\Users\DELLRYZEN3\Documents\Mini project-1')
if not os.path.exists(FRONTEND_DIR):
    FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'Mini project-1'))

@app.route('/')
def index():
    if os.path.exists(os.path.join(FRONTEND_DIR, 'index.html')):
        return send_from_directory(FRONTEND_DIR, 'index.html')
    return send_from_directory(os.path.join(config.BASE_DIR, 'templates'), 'index.html')

@app.route('/style.css')
def serve_css():
    if os.path.exists(os.path.join(FRONTEND_DIR, 'style.css')):
        return send_from_directory(FRONTEND_DIR, 'style.css', mimetype='text/css')
    return send_from_directory(os.path.join(config.BASE_DIR, 'static', 'css'), 'style.css', mimetype='text/css')

@app.route('/script.js')
def serve_js():
    if os.path.exists(os.path.join(FRONTEND_DIR, 'script.js')):
        return send_from_directory(FRONTEND_DIR, 'script.js', mimetype='application/javascript')
    return send_from_directory(os.path.join(config.BASE_DIR, 'static', 'js'), 'script.js', mimetype='application/javascript')

if __name__ == '__main__':
    print("TruFit App running at http://127.0.0.1:5000/")
    app.run(debug=True, host='0.0.0.0', port=5000)