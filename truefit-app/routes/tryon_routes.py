from flask import Blueprint, request, jsonify, current_app
from services.garment_service import get_garments
from services.virtual_tryon import virtual_tryon
import os
import uuid
import cv2
import numpy as np

tryon_bp = Blueprint('tryon', __name__)


@tryon_bp.route('/api/garments', methods=['GET'])
def garments():
    category = request.args.get('category')
    return jsonify({"success": True, "garments": get_garments(category)})


@tryon_bp.route('/api/garments/upload-custom', methods=['POST'])
def upload_custom_garment():
    """Allows users to upload their own dress/garment photo."""
    file = request.files.get('image')
    if not file:
        return jsonify({"success": False, "error": "No garment image uploaded."}), 400

    npimg = np.frombuffer(file.read(), np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_UNCHANGED)
    if img is None:
        return jsonify({"success": False, "error": "Invalid image file."}), 400

    filename = f"custom_dress_{uuid.uuid4().hex[:8]}.png"
    save_path = os.path.join(current_app.config['GARMENTS_FOLDER'], filename)
    cv2.imwrite(save_path, img)

    return jsonify({
        "success": True,
        "garment_filename": filename,
        "garment_path": f"/static/garments/{filename}"
    })


@tryon_bp.route('/api/try-on', methods=['POST'])
def try_on():
    data = request.get_json() or {}
    session_id = data.get('session_id')
    garment_id = data.get('garment_id')
    bottom_id = data.get('bottom_id')
    custom_filename = data.get('custom_garment_filename')
    outfit_type = data.get('outfit_type', 'full')

    if not session_id:
        return jsonify({"success": False, "error": "No user session ID provided."}), 400

    person_path = os.path.join(current_app.config['UPLOAD_FOLDER'], f"{session_id}.jpg")
    if not os.path.exists(person_path):
        return jsonify({"success": False, "error": "Session photo not found. Please capture or upload a photo first."}), 404

    garment_name = ""
    bottom_path = None
    bottom_name = ""
    garments_list = get_garments()

    if custom_filename:
        garment_name = os.path.splitext(os.path.basename(custom_filename))[0]
        garment_path = os.path.join(current_app.config['GARMENTS_FOLDER'], os.path.basename(custom_filename))
        if not os.path.exists(garment_path):
            return jsonify({"success": False, "error": "Custom garment file not found."}), 404
    elif garment_id is not None:
        try:
            g_id = int(garment_id)
        except ValueError:
            return jsonify({"success": False, "error": "Invalid garment_id."}), 400
        garment = next((g for g in garments_list if g["id"] == g_id), None)
        if not garment:
            return jsonify({"success": False, "error": "Garment not found in catalog."}), 404
        garment_name = garment.get("name", "")
        garment_path = os.path.join(current_app.config['GARMENTS_FOLDER'], os.path.basename(garment["image"]))

        # Identify Half-Dress (top) vs Full-Dress (full)
        if garment.get("type") == "top":
            outfit_type = "half"
            # Target matching bottom from user override or default
            target_bot_id = bottom_id or garment.get("default_bottom_id")
            if target_bot_id:
                bot_g = next((g for g in garments_list if g["id"] == int(target_bot_id)), None)
                if bot_g:
                    bottom_name = bot_g.get("name", "")
                    b_path = os.path.join(current_app.config['GARMENTS_FOLDER'], os.path.basename(bot_g["image"]))
                    if os.path.exists(b_path):
                        bottom_path = b_path
        elif garment.get("type") == "bottom":
            outfit_type = "half"
            if bottom_id:
                bot_g = next((g for g in garments_list if g["id"] == int(bottom_id)), None)
                if bot_g:
                    bottom_name = bot_g.get("name", "")
                    b_path = os.path.join(current_app.config['GARMENTS_FOLDER'], os.path.basename(bot_g["image"]))
                    if os.path.exists(b_path):
                        bottom_path = b_path
        else:
            outfit_type = "full"
    else:
        return jsonify({"success": False, "error": "Please select a catalog garment or upload a dress photo."}), 400

    result_path, msg = virtual_tryon(
        person_path, 
        garment_path, 
        current_app.config['RESULTS_FOLDER'], 
        garment_name=garment_name,
        bottom_path=bottom_path,
        bottom_name=bottom_name,
        outfit_type=outfit_type
    )
    if result_path is None:
        return jsonify({"success": False, "error": msg}), 400

    return jsonify({
        "success": True,
        "result_image": "results/" + os.path.basename(result_path),
        "outfit_type": outfit_type
    })