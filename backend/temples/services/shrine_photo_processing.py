from io import BytesIO
from pathlib import Path

from common.storage_cleanup import schedule_stored_file_delete
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError as DRFValidationError
from temples.api.serializers.validators import validate_image_file


def process_shrine_photo(photo, old_display=None):
    try:
        validate_image_file(
            photo.original,
            allowed_ct={"image/jpeg", "image/png", "image/webp"},
            allowed_formats={"JPEG", "PNG", "WEBP"},
            max_bytes=20 * 1024 * 1024,
        )
    except DRFValidationError as exc:
        raise ValidationError(str(exc)) from exc
    photo.original.seek(0)
    with Image.open(photo.original) as image:
        image = ImageOps.exif_transpose(image)
        image.thumbnail((1600, 1600))
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA" if "transparency" in image.info else "RGB")
        # New pixel-only image drops EXIF, GPS, and other metadata.
        clean = Image.new(image.mode, image.size)
        clean.paste(image)
        output = BytesIO()
        clean.save(output, format="WEBP", quality=82)
        photo.width, photo.height = clean.size
    photo.original.seek(0)
    photo.display_image.save(
        Path(photo.original.name).stem + ".webp", ContentFile(output.getvalue()), save=False
    )
    if old_display:
        schedule_stored_file_delete(old_display)
