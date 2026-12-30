"""Rules for the website content the admin edits: what can be saved, and which files can be uploaded."""

import json
import os

from rest_framework.exceptions import ValidationError

MAX_SECTION_BYTES = 256 * 1024  # a whole section, as JSON: far more than any page needs

IMAGE_TYPES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg", ".ico"}
VIDEO_TYPES = {".mp4", ".webm"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_VIDEO_BYTES = 100 * 1024 * 1024

# Links in content may go to a page of the site, another website, an email address or a phone number. Nothing else,
# so a saved link can never run script in a visitor's browser.
SAFE_LINK_PREFIXES = ("/", "#", "http://", "https://", "mailto:", "tel:")


def is_link_field(name):
    return name in ("to", "link") or name.endswith("_link")


def check_links(value, path="data"):
    """Refuse any link field whose address isn't one of the safe kinds."""
    if isinstance(value, dict):
        for k, v in value.items():
            if is_link_field(k) and isinstance(v, str) and v.strip() and not v.strip().lower().startswith(SAFE_LINK_PREFIXES):
                raise ValidationError({"data": f'"{v}" isn\'t a link the site can use. Start it with /, https://, mailto: or tel:.'})
            check_links(v, f"{path}.{k}")
    elif isinstance(value, list):
        for i, v in enumerate(value):
            check_links(v, f"{path}[{i}]")


def clean_section(data):
    if not isinstance(data, dict):
        raise ValidationError({"data": "Expected an object of fields."})
    if len(json.dumps(data)) > MAX_SECTION_BYTES:
        raise ValidationError({"data": "This section is too large to save. Shorten some of its text."})
    check_links(data)
    return data


def check_upload(file):
    ext = os.path.splitext(file.name)[1].lower()
    if ext in IMAGE_TYPES:
        limit, kind = MAX_IMAGE_BYTES, "Images"
    elif ext in VIDEO_TYPES:
        limit, kind = MAX_VIDEO_BYTES, "Videos"
    else:
        raise ValidationError({"file": "Upload a picture (JPG, PNG, WebP, GIF, AVIF, SVG, ICO) or a video (MP4, WebM)."})
    if file.size > limit:
        raise ValidationError({"file": f"{kind} can be at most {limit // (1024 * 1024)} MB."})
    return "image" if ext in IMAGE_TYPES else "video"
