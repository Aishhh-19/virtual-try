from flask import Blueprint, request, jsonify, current_app
from services.image_processing import validate_image
import os, uuid, cv2

upload_bp = Blueprint('upload', __name__)

@upload_bp.route('/api/upload', methods=['POST'])
def upload():
    file = request.files.get('image')
    if not file:
        return jsonify({"success": False, "error": "No image uploaded."}), 400

    import numpy as np
    npimg = np.frombuffer(file.read(), np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    ok, msg = validate_image(img)
    if not ok:
        return jsonify({"success": False, "error": msg}), 400

    session_id = uuid.uuid4().hex
    filename = f"{session_id}.jpg"
    path = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
    cv2.imwrite(path, img)

    return jsonify({"success": True, "session_id": session_id, "image_path": f"uploads/{filename}"})