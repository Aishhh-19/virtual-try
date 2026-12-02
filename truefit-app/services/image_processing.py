import cv2
import numpy as np
import base64

def decode_image(file_storage=None, base64_str=None):
    if file_storage is not None:
        npimg = np.frombuffer(file_storage.read(), np.uint8)
        img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    elif base64_str is not None:
        img_data = base64.b64decode(base64_str.split(',')[-1])
        npimg = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    else:
        return None
    return img

def validate_image(img):
    if img is None:
        return False, "Invalid image format."
    h, w = img.shape[:2]
    if h < 200 or w < 200:
        return False, "Image resolution too low."
    return True, "ok"