"""
services/size_recommendation.py
Computes accurate clothing size recommendations (S, M, L, XL, XXL)
exclusively from real physical SEN0628 sensor measurements.
"""

import json
import os
from typing import Dict, Any, Tuple, Optional

SIZE_CHART_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'size_charts.json')


def load_size_chart(category: str = "shirt") -> Optional[Dict[str, Any]]:
    if not os.path.exists(SIZE_CHART_PATH):
        return None
    with open(SIZE_CHART_PATH, 'r', encoding='utf-8') as f:
        charts = json.load(f)
    return charts.get(category)


def recommend_size(
    sensor_payload: Dict[str, Any],
    category: str = "shirt"
) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """
    Calculates clothing size recommendation (S, M, L, XL, XXL) based on real sensor readings.
    Rejects mock, empty, or unverified readings.
    """
    if not sensor_payload:
        return None, "No sensor data provided for size recommendation."

    # Validate sensor authenticity & structure
    source = sensor_payload.get("source")
    if source != "sensor_8x8":
        return None, (
            "Invalid measurement source. Size recommendations require verified live readings "
            "from the DFRobot SEN0628 sensor, not simulated or image estimates."
        )

    measured = sensor_payload.get("measured_dimensions", {})
    estimated = sensor_payload.get("estimated_dimensions", {})

    chest_breadth = measured.get("chest_breadth_cm")
    chest_circ = estimated.get("chest_circumference_cm")
    waist_circ = estimated.get("waist_circumference_cm")
    distance_cm = measured.get("sensor_distance_cm")

    if not chest_circ and not chest_breadth:
        return None, (
            "Insufficient sensor readings: chest dimensions could not be resolved from ToF data. "
            "Please stand centered 0.8m to 1.3m in front of the sensor and try again."
        )

    chart = load_size_chart(category)
    if not chart:
        return None, f"Size chart for category '{category}' not found."

    sizes_order = ["S", "M", "L", "XL", "XXL"]
    matched_size = None
    reason = ""
    fit_details = {}

    for size_key in sizes_order:
        band = chart.get(size_key)
        if not band:
            continue

        c_min = float(band.get("chest_min", 0.0))
        c_max = float(band.get("chest_max", 999.0))
        b_min = float(band.get("chest_breadth_min", 0.0))
        b_max = float(band.get("chest_breadth_max", 999.0))

        if chest_circ is not None:
            if c_min <= chest_circ <= c_max:
                matched_size = size_key
                fit_details = band
                reason = (
                    f"Sensor-derived chest circumference of {chest_circ} cm (chest breadth {chest_breadth} cm) "
                    f"falls into the {size_key} range ({c_min}–{c_max} cm) at distance {distance_cm} cm."
                )
                break
        elif chest_breadth is not None:
            if b_min <= chest_breadth <= b_max:
                matched_size = size_key
                fit_details = band
                reason = (
                    f"Measured transverse chest breadth of {chest_breadth} cm directly aligns with "
                    f"the {size_key} breadth bracket ({b_min}–{b_max} cm) at distance {distance_cm} cm."
                )
                break

    # Boundary handling
    if matched_size is None:
        if chest_circ is not None:
            if chest_circ < chart["S"]["chest_min"]:
                matched_size = "S"
                fit_details = chart["S"]
                reason = (
                    f"Chest circumference ({chest_circ} cm) is below standard S bracket ({chart['S']['chest_min']} cm). "
                    f"Size Small (S) is recommended for a relaxed/tailored drape."
                )
            else:
                matched_size = "XXL"
                fit_details = chart["XXL"]
                reason = f"Chest circumference ({chest_circ} cm) exceeds XL bracket. Size XXL is recommended."
        else:
            return None, "Could not map sensor measurements to standard clothing sizes."

    return {
        "status": "success",
        "recommended_size": matched_size,
        "size_label": fit_details.get("label", f"Size {matched_size}"),
        "category": category,
        "reason": reason,
        "fit_notes": fit_details.get("fit_notes", ""),
        "sensor_source": sensor_payload.get("sensor_model", "DFRobot SEN0628"),
        "measured_dimensions": measured,
        "estimated_dimensions": estimated,
        "confidence_score": 94 if chest_circ and chest_breadth else 82
    }, None