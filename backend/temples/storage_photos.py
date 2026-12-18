"""Storage isolated from publicly served goshuin objects."""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.files.storage import FileSystemStorage, Storage
from storages.backends.s3 import S3Storage


def photo_url_ttl():
    return max(1, min(600, settings.SHRINE_PHOTO_URL_TTL_SECONDS))


class ShrinePhotoPrivateStorage(S3Storage):
    def __init__(self, **kwargs):
        kwargs.update(
            bucket_name=settings.SHRINE_PHOTO_BUCKET,
            custom_domain=None,
            querystring_auth=True,
            querystring_expire=photo_url_ttl(),
            default_acl=None,
            file_overwrite=False,
            object_parameters={"CacheControl": "private, max-age=600"},
        )
        super().__init__(**kwargs)


class UnconfiguredPhotoStorage(Storage):
    def _save(self, name, content):
        raise ImproperlyConfigured("SHRINE_PHOTO_BUCKET is required")

    def url(self, name):
        raise ImproperlyConfigured("SHRINE_PHOTO_BUCKET is required")

    def exists(self, name):
        raise ImproperlyConfigured("SHRINE_PHOTO_BUCKET is required")


def get_shrine_photo_storage():
    if settings.STORAGE_BACKEND == "r2":
        return (
            ShrinePhotoPrivateStorage()
            if settings.SHRINE_PHOTO_BUCKET
            and settings.SHRINE_PHOTO_BUCKET != settings.AWS_STORAGE_BUCKET_NAME
            else UnconfiguredPhotoStorage()
        )
    return FileSystemStorage(
        location=settings.MEDIA_ROOT / "shrine_photos_private",
        base_url="/media/shrine_photos_private/",
    )
