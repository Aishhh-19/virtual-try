import mediapipe as mp
import numpy as np

mp_pose = mp.solutions.pose

def measure_body(img, user_height_cm=170):
    """Estimated measurements from a single RGB photo using MediaPipe Pose.
    NOTE: these are approximate 2D-derived estimates, not exact measurements."""
    with mp_pose.Pose(static_image_mode=True) as pose:
        results = pose.process(img)

    if not results.pose_landmarks:
        return None, "No person detected in the image."

    h, w = img.shape[:2]
    lm = results.pose_landmarks.landmark

    def pt(i):
        return np.array([lm[i].x * w, lm[i].y * h])

    L_SH, R_SH = 11, 12
    L_HIP, R_HIP = 23, 24
    NOSE = 0
    L_ANKLE, R_ANKLE = 27, 28

    shoulder_px = np.linalg.norm(pt(L_SH) - pt(R_SH))
    hip_px = np.linalg.norm(pt(L_HIP) - pt(R_HIP))
    body_px_height = np.linalg.norm(pt(NOSE) - ((pt(L_ANKLE) + pt(R_ANKLE)) / 2))

    if body_px_height == 0:
        return None, "Could not determine body height in image."

    px_to_cm = user_height_cm / body_px_height

    shoulder_cm = round(shoulder_px * px_to_cm, 1)
    hip_width_cm = round(hip_px * px_to_cm, 1)
    chest_cm = round(shoulder_cm * 2.3, 1)   # width->circumference approximation
    waist_cm = round(hip_width_cm * 2.1, 1)  # width->circumference approximation

    return {
        "shoulder_width": shoulder_cm,
        "chest": chest_cm,
        "waist": waist_cm,
        "hip": round(hip_width_cm * 2.3, 1),
        "source": "image_estimate"
    }, "ok"


def process_sensor_data(sensor_8x8_data):
    """Placeholder for future SEN0628 fusion — not active yet."""
    return None