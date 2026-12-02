"""
routes/recommendation_routes.py
API endpoints for clothing size recommendations.
Enforces real SEN0628 sensor measurements as the required input source.
"""

from flask import Blueprint, request, jsonify
from services.size_recommendation import recommend_size

recommendation_bp = Blueprint('recommendation', __name__)


@recommendation_bp.route('/api/recommend-size', methods=['POST'])
def recommend():
    """
    Computes S, M, L, XL, XXL recommendation based on real sensor measurements.
    """
    data = request.get_json() or {}
    measurements = data.get('measurements')
    category = data.get('category', 'shirt')

    if not measurements:
        return jsonify({
            "success": False,
            "error": "Missing measurements payload. A valid sensor scan is required."
        }), 400

    result, err = recommend_size(measurements, category)
    if err:
        return jsonify({"success": False, "error": err}), 400

    return jsonify({"success": True, **result})