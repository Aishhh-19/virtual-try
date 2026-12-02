"""
routes/sensor_routes.py
API endpoints for physical DFRobot SEN0628 8x8 ToF sensor integration.
Handles Serial communication, Wi-Fi data ingestion, live matrix preview,
and body dimension estimation from physical sensor readings.
"""

from flask import Blueprint, request, jsonify
from services.sensor_measurement import (
    sensor_manager,
    process_real_sensor_data,
    SENSOR_MODEL
)

sensor_bp = Blueprint('sensor', __name__)


@sensor_bp.route('/api/sensor/status', methods=['GET'])
def get_sensor_status():
    """Returns connection, freshness, and hardware status of SEN0628."""
    status = sensor_manager.get_status()
    return jsonify({"success": True, **status})


@sensor_bp.route('/api/sensor/ports', methods=['GET'])
def list_ports():
    """Lists available serial COM ports on the host computer."""
    ports = sensor_manager.list_serial_ports()
    return jsonify({"success": True, "ports": ports})


@sensor_bp.route('/api/sensor/connect', methods=['POST'])
def connect_serial():
    """Connects to ESP32 over USB Serial."""
    data = request.get_json() or {}
    port = data.get('port')
    baud = int(data.get('baud', 115200))

    if not port:
        # If port not specified, try to auto-detect
        available = sensor_manager.list_serial_ports()
        if not available:
            return jsonify({"success": False, "error": "No COM ports detected on host."}), 400
        port = available[0]["port"]

    ok, msg = sensor_manager.start_serial(port, baud)
    if not ok:
        return jsonify({"success": False, "error": msg}), 400

    return jsonify({"success": True, "message": msg, "port": port})


@sensor_bp.route('/api/sensor/disconnect', methods=['POST'])
def disconnect_serial():
    """Disconnects from current serial COM port."""
    sensor_manager.stop_serial()
    return jsonify({"success": True, "message": "Serial connection closed."})


@sensor_bp.route('/api/sensor/data', methods=['POST'])
@sensor_bp.route('/api/sensor/stream', methods=['POST'])
def ingest_sensor_data():
    """
    Ingests live 8x8 matrix stream from ESP32 over Wi-Fi.
    Payload format: {"grid": [[...8x8...]], "unit": "mm"} or {"matrix": [...]}
    """
    data = request.get_json()
    if not data:
        return jsonify({"success": False, "error": "No JSON payload provided."}), 400

    grid = data.get('grid') or data.get('matrix')
    if not grid:
        return jsonify({"success": False, "error": "Missing 'grid' in payload."}), 400

    ok, msg = sensor_manager.update_grid(grid, source="wifi")
    if not ok:
        return jsonify({"success": False, "error": msg}), 400

    return jsonify({"success": True, "message": "Frame received."})


@sensor_bp.route('/api/sensor/live', methods=['GET'])
def get_live_sensor_frame():
    """Returns the latest raw 8x8 distance matrix from physical sensor."""
    grid, err = sensor_manager.get_latest_frame()
    if err:
        return jsonify({"success": False, "error": err, "connected": False}), 503

    status = sensor_manager.get_status()
    return jsonify({
        "success": True,
        "grid": grid,
        "unit": "mm",
        "connected": True,
        "age_seconds": status.get("data_age_seconds"),
        "source": status.get("source_channel")
    })


@sensor_bp.route('/api/sensor/measure', methods=['POST'])
def perform_sensor_measurement():
    """
    Computes body dimensions from real physical sensor frame.
    Optionally accepts a 2nd profile scan for dual-scan orthogonal precision.
    Rejects mock or simulated data.
    """
    data = request.get_json() or {}
    use_current_stream = data.get('use_current_stream', True)
    custom_grid = data.get('grid')
    profile_grid = data.get('profile_grid')

    if custom_grid:
        grid_to_process = custom_grid
    elif use_current_stream:
        grid_to_process, err = sensor_manager.get_latest_frame()
        if err:
            return jsonify({
                "success": False,
                "error": err,
                "hint": "Ensure ESP32 is powered, sensor wired, and serial or Wi-Fi connected."
            }), 503
    else:
        return jsonify({"success": False, "error": "No sensor readings available."}), 400

    result, err = process_real_sensor_data(grid_to_process, profile_grid)
    if err:
        return jsonify({"success": False, "error": err}), 400

    return jsonify({"success": True, "measurements": result})


@sensor_bp.route('/api/sensor-data', methods=['GET'])
def legacy_sensor_data():
    """Backward-compatible endpoint returning real live sensor measurements."""
    grid, err = sensor_manager.get_latest_frame()
    if err:
        return jsonify({"success": False, "error": err}), 503

    result, err2 = process_real_sensor_data(grid)
    if err2:
        return jsonify({"success": False, "error": err2}), 400

    return jsonify({"success": True, "grid": grid, "measurements": result})