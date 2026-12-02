from flask import Blueprint, request, jsonify, current_app
from services.body_measurement import measure_body
import cv2, os

measurement_bp = Blueprint('measurement', __name__)

@measurement_bp.route('/api/measure', methods=['POST'])
def measure():
    data = request.get_json()
    session_id = data.get('session_id')
    height_cm = float(data.get('height_cm', 170))

    img_path = os.path.join(current_app.config['UPLOAD_FOLDER'], f"{session_id}.jpg")
    if not os.path.exists(img_path):
        return jsonify({"success": False, "error": "Session image not found."}), 404

    img = cv2.imread(img_path)
    result, msg = measure_body(img, height_cm)
    if result is None:
        return jsonify({"success": False, "error": msg}), 400

    return jsonify({"success": True, "measurements": result})