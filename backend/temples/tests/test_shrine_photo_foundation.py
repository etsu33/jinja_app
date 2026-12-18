import importlib
from io import BytesIO
from urllib.parse import parse_qs, urlparse

import pytest
from PIL import Image
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from temples.models_photos import ShrinePhoto
from temples.services.shrine_photo_processing import process_shrine_photo
from temples.storage_photos import ShrinePhotoPrivateStorage


def test_migration_series_match():
    first = importlib.import_module("temples.migrations.0127_shrine_photo").Migration
    second = importlib.import_module("temples.migrations_nogis.0026_shrine_photo").Migration
    assert first.dependencies == [("temples", "0126_highlight_answer")]
    assert second.dependencies == [("temples", "0025_highlight_answer")]
    from temples.tests.test_highlights_migrations import normalized_operations

    assert normalized_operations("temples.migrations.0127_shrine_photo") == normalized_operations(
        "temples.migrations_nogis.0026_shrine_photo"
    )


def test_unverified_cannot_be_published():
    with pytest.raises(ValidationError):
        ShrinePhoto(publication_status="published").clean()


@override_settings(
    SHRINE_PHOTO_BUCKET="private-photo",
    SHRINE_PHOTO_URL_TTL_SECONDS=900,
    AWS_ACCESS_KEY_ID="test",
    AWS_SECRET_ACCESS_KEY="test",
    AWS_STORAGE_BUCKET_NAME="public-goshuin",
    AWS_S3_CUSTOM_DOMAIN="public.example",
    AWS_S3_ENDPOINT_URL="https://r2.example",
    AWS_S3_REGION_NAME="auto",
    AWS_S3_SIGNATURE_VERSION="s3v4",
)
def test_signed_photo_url_is_private_and_bounded():
    storage = ShrinePhotoPrivateStorage()
    parsed = urlparse(storage.url("image.webp"))
    query = parse_qs(parsed.query)
    assert storage.custom_domain is None
    assert storage.bucket_name == "private-photo"
    assert parsed.hostname == "r2.example"
    assert query["X-Amz-Expires"] == ["600"]
    assert query["X-Amz-Signature"]
    assert storage.object_parameters == {"CacheControl": "private, max-age=600"}


def test_display_image_is_resized_webp_without_exif(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    buf = BytesIO()
    Image.new("RGB", (2000, 1000)).save(buf, format="JPEG", exif=b"Exif\x00\x00")
    photo = ShrinePhoto(
        original=SimpleUploadedFile("input.jpg", buf.getvalue(), content_type="image/jpeg")
    )
    process_shrine_photo(photo)
    with Image.open(photo.display_image) as image:
        assert image.format == "WEBP"
        assert image.size == (1600, 800)
        assert not image.getexif()


@pytest.fixture
def photo(db):
    from temples.models import Shrine

    shrine = Shrine.objects.create(name_jp="写真テスト神社", address="試験")
    return ShrinePhoto.objects.create(
        shrine=shrine,
        original="original.jpg",
        display_image="display.webp",
        subject="拝殿",
        source_url="https://example.org/source",
        creator="author",
        license_name="CC BY 2.0",
        license_url="https://example.org/license",
        attribution_text="credit",
        rights_evidence="checked",
        rights_status="verified",
        publication_status="published",
        is_representative=True,
    )


@pytest.mark.parametrize(
    "field,value",
    [
        ("rights_status", "unverified"),
        ("rights_status", "hold"),
        ("rights_status", "revoked"),
        ("publication_status", "unpublished"),
        ("is_representative", False),
        ("display_image", ""),
        ("source_url", ""),
        ("creator", ""),
        ("license_name", ""),
        ("license_url", ""),
        ("attribution_text", ""),
        ("rights_evidence", ""),
    ],
)
def test_ineligible_fields_are_never_returned(photo, field, value):
    setattr(photo, field, value)
    photo.save(update_fields=[field])
    assert not ShrinePhoto.objects.eligible_representative().filter(pk=photo.pk).exists()


def test_eligible_and_unique_constraint(photo):
    from django.db import IntegrityError, transaction

    assert ShrinePhoto.objects.eligible_representative().filter(pk=photo.pk).exists()
    with pytest.raises(IntegrityError), transaction.atomic():
        ShrinePhoto.objects.create(
            shrine=photo.shrine,
            original="a",
            publication_status="published",
            is_representative=True,
        )
    ShrinePhoto.objects.create(
        shrine=photo.shrine, original="a", publication_status="draft", is_representative=True
    )
    ShrinePhoto.objects.create(
        shrine=photo.shrine, original="b", publication_status="draft", is_representative=True
    )


def test_admin_revoke_schedules_deletion_only_after_commit(photo, admin_user, rf):
    from unittest.mock import patch
    from django.contrib.admin.sites import AdminSite
    from django.db import transaction
    from temples.admin import ShrinePhotoAdmin

    admin = ShrinePhotoAdmin(ShrinePhoto, AdminSite())
    request = rf.post("/")
    request.user = admin_user
    with patch("common.storage_cleanup.delete_stored_file") as delete:
        with transaction.atomic():
            admin.revoke_photos(request, ShrinePhoto.objects.filter(pk=photo.pk))
            assert not delete.called
        assert not delete.called  # outer test transaction never commits
    photo.refresh_from_db()
    assert photo.rights_status == "revoked"
    assert photo.publication_status == "unpublished"
    assert not ShrinePhoto.objects.eligible_representative().filter(pk=photo.pk).exists()


def test_detail_api_photo_and_no_store(photo, client):
    response = client.get(f"/api/shrines/{photo.shrine_id}/data/")
    assert response.status_code == 200
    assert response["Cache-Control"] == "private, no-store"
    assert response.json()["representative_photo"]["alt"] == "拝殿"
    photo.publication_status = "unpublished"
    photo.save(update_fields=["publication_status"])
    assert (
        client.get(f"/api/shrines/{photo.shrine_id}/data/").json()["representative_photo"] is None
    )


def test_revoke_commit_and_rollback_callbacks(
    photo, admin_user, rf, django_capture_on_commit_callbacks
):
    from unittest.mock import patch
    from django.contrib.admin.sites import AdminSite
    from django.db import transaction
    from temples.admin import ShrinePhotoAdmin

    admin = ShrinePhotoAdmin(ShrinePhoto, AdminSite())
    request = rf.post("/")
    request.user = admin_user
    with patch("common.storage_cleanup.delete_stored_file") as delete:
        with django_capture_on_commit_callbacks(execute=True) as callbacks:
            try:
                with transaction.atomic():
                    admin.revoke_photos(request, ShrinePhoto.objects.filter(pk=photo.pk))
                    raise RuntimeError("rollback")
            except RuntimeError:
                pass
        assert not callbacks
        assert not delete.called
        photo.refresh_from_db()
        assert photo.rights_status == "verified"
        with django_capture_on_commit_callbacks(execute=True) as callbacks:
            admin.revoke_photos(request, ShrinePhoto.objects.filter(pk=photo.pk))
            assert not delete.called
        assert len(callbacks) == 2
        assert delete.call_count == 2


def test_missing_bucket_fails_closed(settings):
    from django.core.exceptions import ImproperlyConfigured
    from temples.storage_photos import get_shrine_photo_storage

    settings.STORAGE_BACKEND = "r2"
    settings.SHRINE_PHOTO_BUCKET = ""
    storage = get_shrine_photo_storage()
    with pytest.raises(ImproperlyConfigured):
        storage.url("secret.webp")
    with pytest.raises(ImproperlyConfigured):
        storage.save("secret.webp", SimpleUploadedFile("secret.webp", b"data"))


@override_settings(
    STORAGE_BACKEND="r2",
    SHRINE_PHOTO_BUCKET="private-photo",
    SHRINE_PHOTO_URL_TTL_SECONDS=600,
    AWS_ACCESS_KEY_ID="test",
    AWS_SECRET_ACCESS_KEY="test",
    AWS_STORAGE_BUCKET_NAME="public-goshuin",
    AWS_S3_CUSTOM_DOMAIN="public.example",
    AWS_QUERYSTRING_AUTH=False,
    AWS_S3_ENDPOINT_URL="https://r2.example",
    AWS_S3_REGION_NAME="auto",
    AWS_S3_SIGNATURE_VERSION="s3v4",
)
def test_public_goshuin_storage_is_unchanged():
    from storages.backends.s3 import S3Storage

    default_storage = S3Storage()
    photo_storage = ShrinePhotoPrivateStorage()
    public = urlparse(default_storage.url("goshuin/test.jpg"))
    assert public.hostname == "public.example"
    assert not public.query
    assert default_storage.bucket_name != photo_storage.bucket_name


@pytest.mark.django_db(transaction=True)
def test_migration_roundtrip_preserves_existing_shrine_rows():
    from django.db import connection
    from django.db.migrations.loader import MigrationLoader
    from django.contrib.auth import get_user_model
    from temples.models import Goshuin, Shrine, ShrineDeity, ShrineHistory

    shrine = Shrine.objects.create(name_jp="移行前の神社", address="移行前の住所")
    ShrineDeity.objects.create(shrine=shrine, display_name="祭神")
    ShrineHistory.objects.create(
        shrine=shrine, history_type="founding", title="由緒", content="本文"
    )
    user = get_user_model().objects.create_user(username="migration_photo_fixture")
    Goshuin.objects.create(shrine=shrine, user=user, title="御朱印")

    def snapshot():
        return [
            list(model.objects.order_by("pk").values())
            for model in (Shrine, ShrineDeity, ShrineHistory, Goshuin)
        ]

    existing = snapshot()
    loader = MigrationLoader(connection)
    leaf = loader.graph.leaf_nodes("temples")[0]
    assert leaf[1] in {"0127_shrine_photo", "0026_shrine_photo"}
    migration = loader.disk_migrations[leaf]
    before = loader.project_state(migration.dependencies)
    with connection.schema_editor() as editor:
        migration.unapply(before.clone(), editor)
    try:
        with connection.schema_editor() as editor:
            migration.apply(before.clone(), editor)
        assert snapshot() == existing
    finally:
        if "temples_shrinephoto" not in connection.introspection.table_names():
            with connection.schema_editor() as editor:
                migration.apply(before.clone(), editor)


def test_invalid_image_format_is_rejected():
    data = BytesIO()
    Image.new("RGB", (4, 4)).save(data, format="GIF")
    photo = ShrinePhoto(
        original=SimpleUploadedFile("wrong.gif", data.getvalue(), content_type="image/gif")
    )
    with pytest.raises(ValidationError):
        process_shrine_photo(photo)
