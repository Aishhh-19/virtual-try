import json, os

def get_garments(category=None):
    path = os.path.join(os.path.dirname(__file__), '..', 'data', 'garments.json')
    with open(path, encoding='utf-8') as f:
        garments = json.load(f)
    if category:
        c_lower = category.lower()
        garments = [g for g in garments if g.get("category", "").lower() == c_lower or g.get("section", "").lower() == c_lower]
    return garments