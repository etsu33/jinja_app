from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from .storage_photos import get_shrine_photo_storage

RIGHTS_FIELDS = (
    "source_url",
    "creator",
    "license_name",
    "license_url",
    "attribution_text",
    "rights_evidence",
)


class ShrinePhotoQuerySet(models.QuerySet):
    def eligible_representative(self):
        qs = self.filter(
            rights_status="verified", publication_status="published", is_representative=True
        ).exclude(display_image="")
        for field in RIGHTS_FIELDS:
            qs = qs.exclude(**{field: ""}).exclude(**{field + "__regex": r"^\s*$"})
        return qs


class ShrinePhoto(models.Model):
    shrine = models.ForeignKey("temples.Shrine", on_delete=models.CASCADE, related_name="photos")
    original = models.ImageField(
        storage=get_shrine_photo_storage, upload_to="shrine_photos/original/"
    )
    display_image = models.ImageField(
        storage=get_shrine_photo_storage, upload_to="shrine_photos/display/", blank=True
    )
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    subject = models.CharField(max_length=200)
    source_url = models.URLField()
    creator = models.CharField(max_length=255)
    license_name = models.CharField(max_length=64)
    license_url = models.URLField()
    attribution_text = models.TextField()
    modification_note = models.CharField(max_length=255, blank=True)
    rights_evidence = models.TextField()
    rights_evidence_url = models.URLField(blank=True)
    rights_status = models.CharField(
        max_length=20,
        choices=[(x, x) for x in ("unverified", "verified", "hold", "revoked")],
        default="unverified",
    )
    rights_verified_at = models.DateTimeField(null=True, blank=True)
    publication_status = models.CharField(
        max_length=20,
        choices=[(x, x) for x in ("draft", "published", "unpublished")],
        default="draft",
    )
    is_representative = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    objects = ShrinePhotoQuerySet.as_manager()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["shrine"],
                condition=Q(is_representative=True, publication_status="published"),
                name="uniq_published_representative_photo_per_shrine",
            )
        ]

    def clean(self):
        super().clean()
        if self.publication_status == "published" and (
            self.rights_status != "verified"
            or not self.is_representative
            or not self.display_image
            or any(not str(getattr(self, field) or "").strip() for field in RIGHTS_FIELDS)
        ):
            raise ValidationError("公開には権利確認、代表指定、表示画像と権利情報が必要です。")
