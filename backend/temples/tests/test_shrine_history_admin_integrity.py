"""由緒・歴史の管理画面が、編集していない値を変えずに保存することを確かめる。

画面の HTML から入力欄の値を読み取り、ブラウザと同じ形で送り返す（GET → POST → DB）。
"""

from __future__ import annotations

from datetime import datetime, timezone as dt_timezone
from html.parser import HTMLParser

import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.forms.models import model_to_dict
from django.urls import reverse
from django.utils import timezone
from temples.models import Shrine, ShrineHistory, ShrineKnowledgeSource

pytestmark = pytest.mark.django_db

UTC = dt_timezone.utc
CREATED_AT = datetime(2026, 8, 10, 7, 16, 44, 347595, tzinfo=UTC)
VERIFIED_AT = datetime(2026, 8, 6, 7, 7, 27, 455917, tzinfo=UTC)
ADD_URL = "admin:temples_shrinehistory_add"
CHANGE_URL = "admin:temples_shrinehistory_change"


class _FormReader(HTMLParser):
    """由緒の編集フォームから、ブラウザが送る値と出典の選択肢を読み取る。"""

    def __init__(self):
        super().__init__()
        self.in_form = False
        self.data: dict[str, list[str]] = {}
        self.options: dict[str, dict[str, str]] = {}
        self._select = None
        self._option = None
        self._textarea = None
        self._text = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "form":
            self.in_form = a.get("id") == "shrinehistory_form"
        if not self.in_form:
            return
        if tag == "input" and a.get("name") and a.get("type") not in ("submit", "file"):
            if a.get("type") in ("checkbox", "radio") and "checked" not in a:
                return
            self.data.setdefault(a["name"], []).append(a.get("value") or "")
        elif tag == "select" and a.get("name"):
            self._select = a["name"]
            self.options[self._select] = {}
        elif tag == "option" and self._select:
            self._option = a.get("value") or ""
            self._text = ""
            if "selected" in a:
                self.data.setdefault(self._select, []).append(self._option)
        elif tag == "textarea" and a.get("name"):
            self._textarea = a["name"]
            self._text = ""

    def handle_data(self, data):
        if self._option is not None or self._textarea:
            self._text += data

    def handle_endtag(self, tag):
        if tag == "option" and self._option is not None:
            self.options[self._select][self._option] = self._text.strip()
            self._option = None
        elif tag == "select":
            self._select = None
        elif tag == "textarea" and self._textarea:
            # HTML の仕様どおり、textarea の先頭の改行1つは値に含めない。
            self.data[self._textarea] = [self._text.removeprefix("\n")]
            self._textarea = None
        elif tag == "form":
            self.in_form = False


def _read(client, url) -> _FormReader:
    response = client.get(url, secure=True)
    assert response.status_code == 200
    reader = _FormReader()
    reader.feed(response.content.decode())
    return reader


def _post(client, url, data):
    return client.post(url, data, secure=True)


def _snapshot(history) -> dict:
    """updated_at 以外の全項目と出典。"""
    history = ShrineHistory.objects.get(pk=history.pk)
    values = model_to_dict(history, exclude=["sources"])
    values["created_at"] = history.created_at
    values["sources"] = sorted(history.sources.values_list("pk", flat=True))
    return values


@pytest.fixture
def sources():
    """種類と題名が同じで、URL だけが違う別の文書。"""
    return [
        ShrineKnowledgeSource.objects.create(
            source_type="shrine_official", title="御由緒", url=f"https://example.com/{name}/"
        )
        for name in ("a", "b")
    ]


@pytest.fixture
def history(sources):
    obj = ShrineHistory.objects.create(
        shrine=Shrine.objects.create(name_jp="管理画面試験神社", address="試験所在地"),
        history_type="founding",
        title="御祭神ご鎮座",
        content="天平2年(730)、御祭神が鎮座した。",
        period_text="天平2年(730)",
        sort_order=1,
        verification_status="source_confirmed",
        confidence="high",
        verified_at=VERIFIED_AT,
        note="",
        created_at=CREATED_AT,
    )
    obj.sources.set([sources[0]])
    # updated_at は auto_now のため、過去の値にして保存時の更新を確かめられるようにする。
    ShrineHistory.objects.filter(pk=obj.pk).update(updated_at=CREATED_AT)
    obj.refresh_from_db()
    return obj


@pytest.fixture
def change_url(history):
    return reverse(CHANGE_URL, args=[history.pk])


def test_saving_untouched_form_changes_only_updated_at(admin_client, history, change_url):
    before = _snapshot(history)
    started = timezone.now()

    response = _post(admin_client, change_url, _read(admin_client, change_url).data)

    assert response.status_code == 302
    assert _snapshot(history) == before
    history.refresh_from_db()
    assert history.created_at == CREATED_AT
    assert history.verified_at == VERIFIED_AT
    assert started <= history.updated_at <= timezone.now()


def test_editing_business_fields_preserves_everything_else(admin_client, history, change_url):
    before = _snapshot(history)
    data = _read(admin_client, change_url).data
    data.update(
        history_type="tradition",
        content="天平2年(730)に御祭神が鎮座したと伝えられている。",
        note="社伝上の年代のためtraditionとして扱う。",
        verified_at_0="2026-12-20",
        verified_at_1="16:26:00",
    )

    assert _post(admin_client, change_url, data).status_code == 302

    assert _snapshot(history) == {
        **before,
        "history_type": "tradition",
        "content": "天平2年(730)に御祭神が鎮座したと伝えられている。",
        "note": "社伝上の年代のためtraditionとして扱う。",
        # 画面は日本時間、DB は UTC。
        "verified_at": datetime(2026, 12, 20, 7, 26, tzinfo=UTC),
    }


@pytest.mark.parametrize(
    ("typed", "expected"),
    [
        ("16:07:27.455917", VERIFIED_AT),
        ("16:07:27", VERIFIED_AT.replace(microsecond=0)),
        ("16:07", VERIFIED_AT.replace(second=0, microsecond=0)),
    ],
)
def test_verified_at_accepts_each_time_precision(
    admin_client, history, change_url, typed, expected
):
    ShrineHistory.objects.filter(pk=history.pk).update(verified_at=timezone.now())
    data = _read(admin_client, change_url).data
    data.update(verified_at_0="2026-08-06", verified_at_1=typed)

    assert _post(admin_client, change_url, data).status_code == 302

    history.refresh_from_db()
    assert history.verified_at == expected


def test_form_shows_verified_at_with_its_fraction(admin_client, change_url):
    data = _read(admin_client, change_url).data

    assert data["verified_at_0"] == ["2026-08-06"]
    assert data["verified_at_1"] == ["16:07:27.455917"]


def test_posted_system_timestamps_are_ignored(admin_client, history, change_url):
    data = _read(admin_client, change_url).data
    assert not [name for name in data if "created_at" in name or "updated_at" in name]
    for name in ("created_at", "updated_at"):
        data.update({name: "1999-01-01", f"{name}_0": "1999-01-01", f"{name}_1": "00:00:00"})

    assert _post(admin_client, change_url, data).status_code == 302

    history.refresh_from_db()
    assert history.created_at == CREATED_AT
    assert history.updated_at.year != 1999


def test_new_history_gets_created_at_and_sources(admin_client, history, sources):
    url = reverse(ADD_URL)
    data = _read(admin_client, url).data
    data.update(
        shrine=str(history.shrine_id),
        history_type="tradition",
        title="新しい伝承",
        content="新しい伝承が伝えられている。",
        sources=[str(sources[1].pk)],
    )
    started = timezone.now()

    assert _post(admin_client, url, data).status_code == 302

    created = ShrineHistory.objects.get(title="新しい伝承")
    assert started <= created.created_at <= timezone.now()
    assert created.verified_at is None
    assert list(created.sources.all()) == [sources[1]]


def test_source_options_are_distinguishable(admin_client, change_url, sources):
    bibliographic = ShrineKnowledgeSource.objects.create(
        source_type="local_history", title="御由緒", bibliography="試験町史 12頁"
    )

    reader = _read(admin_client, change_url)

    options = reader.options["sources"]
    for source in sources:
        assert options[str(source.pk)] == f"#{source.pk} shrine_official: 御由緒 | {source.url}"
    assert options[str(bibliographic.pk)] == (
        f"#{bibliographic.pk} local_history: 御由緒 | 試験町史 12頁"
    )
    assert reader.data["sources"] == [str(sources[0].pk)]


def test_only_selected_sources_change(admin_client, history, change_url, sources):
    data = _read(admin_client, change_url).data

    data["sources"] = [str(s.pk) for s in sources]
    assert _post(admin_client, change_url, data).status_code == 302
    assert set(history.sources.all()) == set(sources)

    data["sources"] = [str(sources[1].pk)]
    assert _post(admin_client, change_url, data).status_code == 302
    assert list(history.sources.all()) == [sources[1]]
    assert ShrineKnowledgeSource.objects.count() == 2


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"content": "   "}, "content"),
        ({"verified_at_0": "", "verified_at_1": ""}, "verified_at"),
        ({"sources": ["999999"]}, "sources"),
    ],
)
def test_invalid_input_is_rejected_without_saving(
    admin_client, history, change_url, changes, field
):
    before = _snapshot(history)
    data = _read(admin_client, change_url).data
    data.update(changes)

    response = _post(admin_client, change_url, data)

    assert response.status_code == 200
    assert field in response.context["adminform"].form.errors
    assert _snapshot(history) == before
    history.refresh_from_db()
    assert history.updated_at == CREATED_AT


def test_view_only_staff_and_anonymous_cannot_save(client, admin_client, history, change_url):
    before = _snapshot(history)
    data = _read(admin_client, change_url).data
    data["content"] = "書き換え"

    assert "/login/" in _post(client, change_url, data).url

    viewer = get_user_model().objects.create_user(
        username="history-viewer", password="unused", is_staff=True
    )
    viewer.user_permissions.add(
        Permission.objects.get(codename="view_shrinehistory", content_type__app_label="temples")
    )
    client.force_login(viewer)
    assert client.get(change_url, secure=True).status_code == 200
    assert _post(client, change_url, data).status_code == 403
    assert _snapshot(history) == before
