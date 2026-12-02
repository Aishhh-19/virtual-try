import os
import shutil
import uuid
import tempfile
import numpy as np
from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError
import httpx
from gradio_client import Client, handle_file

HF_TOKEN = os.getenv("HF_TOKEN") or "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"
DIFFUSION_TIMEOUT = httpx.Timeout(240.0, connect=60.0, read=240.0, write=240.0)
_client = None


def _get_client():
    global _client
    if _client is None:
        spaces = [
            "https://yisol-idm-vton.hf.space/",
            "https://nymbo-virtual-try-on.hf.space/",
            "yisol/IDM-VTON",
            "Nymbo/Virtual-Try-On"
        ]
        for space in spaces:
            try:
                _client = Client(space, token=HF_TOKEN, httpx_kwargs={"timeout": DIFFUSION_TIMEOUT})
                if _client is not None:
                    break
            except Exception:
                try:
                    _client = Client(space, httpx_kwargs={"timeout": DIFFUSION_TIMEOUT})
                    if _client is not None:
                        break
                except Exception:
                    pass
    return _client


def _to_rgb(im):
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        return bg
    return im.convert("RGB")


def create_outfit_composite(top_path, bottom_path, out_path):
    """Cleanly composites top and bottom garments onto a studio-grade white canvas for full outfit try-on."""
    canvas_w, canvas_h = 768, 1024
    canvas = Image.new('RGB', (canvas_w, canvas_h), (255, 255, 255))
    
    top = Image.open(top_path)
    top = ImageOps.exif_transpose(top).convert('RGBA')
    bot = Image.open(bottom_path)
    bot = ImageOps.exif_transpose(bot).convert('RGBA')
    
    # Scale top to upper half
    top_max_w, top_max_h = 560, 440
    top.thumbnail((top_max_w, top_max_h), Image.LANCZOS)
    top_x = (canvas_w - top.width) // 2
    top_y = 50
    
    # Scale bottom to lower half
    bot_max_w, bot_max_h = 560, 540
    bot.thumbnail((bot_max_w, bot_max_h), Image.LANCZOS)
    bot_x = (canvas_w - bot.width) // 2
    bot_y = top_y + top.height - 15
    if bot_y + bot.height > canvas_h - 20:
        bot_y = canvas_h - bot.height - 20
        
    canvas.paste(top, (top_x, top_y), mask=top.split()[-1] if top.mode == 'RGBA' else None)
    canvas.paste(bot, (bot_x, bot_y), mask=bot.split()[-1] if bot.mode == 'RGBA' else None)
    canvas.save(out_path, 'JPEG', quality=95)
    return out_path


def _prepare_garment(src_path, tmp_dir):
    try:
        with Image.open(src_path) as im:
            im.load()
            im = _to_rgb(ImageOps.exif_transpose(im))
            if min(im.size) < 256:
                raise ValueError("Image too small (minimum 256 px).")
            im.thumbnail((1024, 1024))
            out = os.path.join(tmp_dir, "dress.jpg")
            im.save(out, "JPEG", quality=92, optimize=True)
            return out
    except (UnidentifiedImageError, OSError):
        raise ValueError("Invalid image file.")


def _prepare_person(src_path, tmp_dir):
    """Fix rotation, crop to 3:4. Returns (model_copy_768x1024, hi_res_copy)."""
    try:
        with Image.open(src_path) as im:
            im.load()
            im = _to_rgb(ImageOps.exif_transpose(im))
    except (UnidentifiedImageError, OSError):
        raise ValueError("Invalid image file.")
    w, h = im.size
    if min(w, h) < 256:
        raise ValueError("Image too small (minimum 256 px).")
    ratio = 3 / 4
    if w / h > ratio:                      # too wide: crop the sides
        new_w = int(h * ratio)
        left = (w - new_w) // 2
        im = im.crop((left, 0, left + new_w, h))
    else:                                  # too tall: crop top and bottom
        new_h = int(w / ratio)
        top = (h - new_h) // 2
        im = im.crop((0, top, w, top + new_h))

    hi = im.copy()
    hi.thumbnail((1152, 1536), Image.LANCZOS)
    hi_path = os.path.join(tmp_dir, "person_hi.png")
    hi.save(hi_path)

    model_img = im.resize((768, 1024), Image.LANCZOS)
    model_path = os.path.join(tmp_dir, "person.jpg")
    model_img.save(model_path, "JPEG", quality=92, optimize=True)
    return model_path, hi_path


def _prepare_weshop_image(src_path, tmp_dir, prefix="img", max_dim=1024):
    """Lightweight preprocessing to ensure fast, failure-proof socket write to diffusion server."""
    try:
        with Image.open(src_path) as im:
            im.load()
            im = _to_rgb(ImageOps.exif_transpose(im))
            im.thumbnail((max_dim, max_dim), Image.LANCZOS)
            out_path = os.path.join(tmp_dir, f"{prefix}_opt.jpg")
            im.save(out_path, "JPEG", quality=92, optimize=True)
            return out_path
    except Exception:
        return src_path


def _restore_original(hi_path, result_path, mask_path, out_path):
    """Use the AI result only inside the clothes mask. Everything else stays from the sharp original."""
    res = Image.open(result_path).convert("RGB")
    m = Image.open(mask_path).convert("RGB").resize(res.size, Image.NEAREST)

    black = np.array(m).max(axis=2) <= 6
    mask = Image.fromarray((black * 255).astype("uint8"), "L")
    mask = mask.filter(ImageFilter.MinFilter(5))
    mask = mask.filter(ImageFilter.MaxFilter(13))
    mask = mask.filter(ImageFilter.GaussianBlur(4))

    hi = Image.open(hi_path).convert("RGB")
    if np.array(mask).mean() < 3:          # mask not found: keep raw result
        res.resize(hi.size, Image.LANCZOS).save(out_path)
        return
    res_hi = res.resize(hi.size, Image.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=1.2, percent=80, threshold=2))
    mask_hi = mask.resize(hi.size, Image.BICUBIC)
    Image.composite(res_hi, hi, mask_hi).save(out_path)


def is_full_body_garment(garment_path, garment_name=""):
    """Detect whether garment is a full-body outfit (chudithar, suit, saree, gown, kurti) or upper-body top."""
    name_lower = (garment_name or "").lower()
    path_lower = os.path.basename(garment_path).lower()
    full_body_keywords = [
        "suit", "sharara", "saree", "sari", "skirt", "dress", "chudi", 
        "chudithar", "salwar", "kurti", "kurta", "gown", "lehenga", 
        "anarkali", "trouser", "flare", "full", "frock", "co-ord"
    ]
    if any(k in name_lower or k in path_lower for k in full_body_keywords):
        return True
    
    # Check image aspect ratio (full-body dresses are typically tall)
    try:
        with Image.open(garment_path) as im:
            w, h = im.size
            if h / w > 1.25:
                return True
    except Exception:
        pass
    return False


def _run_weshop_tryon(person_path, garment_path, out_dir):
    """High-fidelity diffusion try-on supporting full-body dresses and half-body outfits."""
    tmp_dir = tempfile.mkdtemp()
    try:
        opt_person = _prepare_weshop_image(person_path, tmp_dir, prefix="person")
        opt_garment = _prepare_weshop_image(garment_path, tmp_dir, prefix="garment")

        client = None
        try:
            client = Client("WeShopAI/WeShopAI-Virtual-Try-On", token=HF_TOKEN, httpx_kwargs={"timeout": DIFFUSION_TIMEOUT})
        except Exception:
            client = Client("WeShopAI/WeShopAI-Virtual-Try-On", httpx_kwargs={"timeout": DIFFUSION_TIMEOUT})

        res = client.predict(
            main_image=handle_file(opt_garment),
            background_image=handle_file(opt_person),
            api_name="/generate_image"
        )
        res_path = res["path"] if isinstance(res, dict) else res
        if not res_path or not os.path.exists(res_path):
            raise RuntimeError("No image returned from try-on model.")
        os.makedirs(out_dir, exist_ok=True)
        out = os.path.join(out_dir, f"result_{uuid.uuid4().hex}.png")
        shutil.copy(res_path, out)
        return out
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def _run_idm_vton(person_path, dress_path, description="dress", out_dir="static/results"):
    """IDM-VTON upper-body diffusion engine."""
    tmp_dir = tempfile.mkdtemp()
    try:
        person, person_hi = _prepare_person(person_path, tmp_dir)
        dress = _prepare_garment(dress_path, tmp_dir)
        client = _get_client()
        if client is None:
            raise RuntimeError("Could not connect to IDM-VTON service.")
        result = client.predict(
            dict={"background": handle_file(person), "layers": [], "composite": None},
            garm_img=handle_file(dress),
            garment_des=description,
            is_checked=True,
            is_checked_crop=False,
            denoise_steps=30,
            seed=42,
            api_name="/tryon",
        )
        os.makedirs(out_dir, exist_ok=True)
        out = os.path.join(out_dir, f"result_{uuid.uuid4().hex}.png")
        try:
            _restore_original(person_hi, result[0], result[1], out)
        except Exception:
            shutil.copy(result[0], out)
        return out
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def run_tryon(person_path, dress_path, garment_name="", description="", out_dir="static/results", bottom_path=None, bottom_name="", outfit_type="full"):
    """
    Virtual Try-On handler:
    - If full-dress: Applies full dress to the complete body silhouette (neck down to ankles).
    - If half-dress with matching bottom: Combines top + bottom into a studio ensemble and fits both pieces simultaneously.
    """
    tmp_cleanup = None
    target_dress_path = dress_path

    # If matching bottom is provided or if it's a half-outfit with bottom:
    if bottom_path and os.path.exists(bottom_path):
        tmp_dir = tempfile.mkdtemp()
        tmp_cleanup = tmp_dir
        composite_path = os.path.join(tmp_dir, f"outfit_{uuid.uuid4().hex[:8]}.jpg")
        try:
            create_outfit_composite(dress_path, bottom_path, composite_path)
            target_dress_path = composite_path
            if not description:
                description = f"complete coordinated outfit set with {garment_name} upper body top and matching {bottom_name} lower body trousers, perfectly styled from head to toe"
        except Exception as ce:
            print(f"[Try-on] Outfit composite note: {ce}")
            target_dress_path = dress_path

    if not description:
        full_body = is_full_body_garment(target_dress_path, garment_name)
        description = "traditional full body Indian dress, saree, chudithar, salwar suit with pants and dupatta" if full_body else "short sleeve top"

    last_err = None
    try:
        # 1. Primary: WeShopAI diffusion (supports full-body outfits and coordinated top+bottom sets without cut-off)
        try:
            return _run_weshop_tryon(person_path, target_dress_path, out_dir)
        except Exception as e:
            last_err = e
            print(f"[Try-on] Primary diffusion model error ({e}), trying IDM-VTON...")

        # 2. Secondary Fallback: IDM-VTON
        try:
            return _run_idm_vton(person_path, target_dress_path, description=description, out_dir=out_dir)
        except Exception as e2:
            print(f"[Try-on] IDM-VTON fallback error ({e2})")
            err_msg = str(e2)
            if "timed out" in err_msg.lower() or (last_err and "timed out" in str(last_err).lower()):
                raise RuntimeError("Virtual Try-On server connection timed out while uploading image to diffusion AI. Please check your internet connection and try again.")
            raise RuntimeError(f"Virtual try-on generation failed: {e2}")
    finally:
        if tmp_cleanup and os.path.exists(tmp_cleanup):
            shutil.rmtree(tmp_cleanup, ignore_errors=True)


def virtual_tryon(person_path, garment_path, results_folder, garment_name="", bottom_path=None, bottom_name="", outfit_type="full"):
    try:
        out = run_tryon(
            person_path, 
            garment_path, 
            garment_name=garment_name, 
            out_dir=results_folder, 
            bottom_path=bottom_path, 
            bottom_name=bottom_name, 
            outfit_type=outfit_type
        )
        return out, "Success"
    except Exception as e:
        return None, str(e)