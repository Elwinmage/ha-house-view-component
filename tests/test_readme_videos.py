"""The "Videos" section of the READMEs is written from what the YouTube channel answers."""

import importlib.util
import json
import pathlib
import subprocess
import urllib.error
from xml.etree import ElementTree

import pytest

REPO = pathlib.Path(__file__).parents[1]
spec = importlib.util.spec_from_file_location("readme_videos", REPO / "scripts" / "readme_videos.py")
videos = importlib.util.module_from_spec(spec)
spec.loader.exec_module(videos)

FEED = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/"
      xmlns="http://www.w3.org/2005/Atom">
 <title>Uploads</title>
 <entry>
  <id>yt:video:aaaaaaaaaa1</id>
  <yt:videoId>aaaaaaaaaa1</yt:videoId>
  <title>House View: tap a room, see what is inside #homeassistant #shorts</title>
  <link rel="alternate" href="https://www.youtube.com/shorts/aaaaaaaaaa1"/>
  <media:group><media:title>not this one</media:title></media:group>
 </entry>
 <entry>
  <yt:videoId>bbbbbbbbbb2</yt:videoId>
  <title>Reef tank feeding time</title>
 </entry>
</feed>
"""


def not_found(url="https://example.org"):
    return urllib.error.HTTPError(url, 404, "Not Found", {}, None)


def test_fetch_asks_with_a_name_and_gives_the_answer(monkeypatch):
    asked = []

    class Answer:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def read(self):
            return b"hello"

    def urlopen(request, timeout):
        asked.append((request.full_url, request.get_header("User-agent"), timeout))
        return Answer()

    monkeypatch.setattr(videos.urllib.request, "urlopen", urlopen)
    assert videos.fetch("https://example.org/feed") == b"hello"
    assert asked == [("https://example.org/feed", "house-view-readme-videos", 30)]


def test_read_tells_nothing_there_from_an_error(monkeypatch):
    monkeypatch.setattr(videos, "fetch", lambda url: b"ok")
    assert videos.read("u") == b"ok"

    def missing(url):
        raise not_found(url)

    monkeypatch.setattr(videos, "fetch", missing)
    assert videos.read("u") is None

    def refused(url):
        raise urllib.error.HTTPError(url, 403, "Forbidden", {}, None)

    monkeypatch.setattr(videos, "fetch", refused)
    with pytest.raises(urllib.error.HTTPError):
        videos.read("u")


def test_api_reads_every_page(monkeypatch):
    pages = {
        "": {
            "items": [
                {"snippet": {"title": "House View one", "resourceId": {"videoId": "a1"}}},
                {"snippet": {"title": "Private video"}},
                {},
            ],
            "nextPageToken": "p2",
        },
        "p2": {"items": [{"snippet": {"title": "House View two", "resourceId": {"videoId": "a2"}}}]},
    }
    asked = []

    def read(url):
        query = dict(pair.split("=") for pair in url.split("?")[1].split("&"))
        asked.append(query)
        return json.dumps(pages[query.get("pageToken", "")]).encode()

    monkeypatch.setattr(videos, "read", read)
    assert videos.from_api("shorts", "KEY") == [
        ("a1", "House View one"),
        ("", "Private video"),
        ("", ""),
        ("a2", "House View two"),
    ]
    assert asked[0] == {"part": "snippet", "maxResults": "50", "playlistId": "UUSHt_LL8k9sByNVVUt6QebVzA", "key": "KEY"}
    assert asked[1]["pageToken"] == "p2"
    # a channel without videos of a kind has no such playlist
    monkeypatch.setattr(videos, "read", lambda url: None)
    assert videos.from_api("long", "KEY") == []
    # (and an answer without items is the end)
    monkeypatch.setattr(videos, "read", lambda url: b"{}")
    assert videos.from_api("long", "KEY") == []


def test_ytdlp_reads_the_tab_of_the_channel(monkeypatch):
    ran = []

    def run(cmd, **options):
        ran.append((cmd, options))
        return subprocess.CompletedProcess(
            cmd, 0, stdout="a1\tHouse View: one\nwarning without a tab\na2\tTwo\twith a tab\n"
        )

    monkeypatch.setattr(videos.subprocess, "run", run)
    assert videos.from_ytdlp("shorts") == [
        ("a1", "House View: one"),
        ("warning without a tab", ""),
        ("a2", "Two\twith a tab"),
    ]
    assert ran[0][0][-1] == "https://www.youtube.com/@elwinmage/shorts"
    assert ran[0][1]["check"] is True
    videos.from_ytdlp("long")
    assert ran[1][0][-1] == "https://www.youtube.com/@elwinmage/videos"


def test_feed_gives_the_latest_videos(monkeypatch):
    asked = []

    def read(url):
        asked.append(url)
        return FEED.encode()

    monkeypatch.setattr(videos, "read", read)
    assert videos.from_feed("long") == [
        ("aaaaaaaaaa1", "House View: tap a room, see what is inside #homeassistant #shorts"),
        ("bbbbbbbbbb2", "Reef tank feeding time"),
    ]
    assert asked == ["https://www.youtube.com/feeds/videos.xml?playlist_id=UULFt_LL8k9sByNVVUt6QebVzA"]
    monkeypatch.setattr(videos, "read", lambda url: None)
    assert videos.from_feed("shorts") == []


def test_only_the_videos_of_the_project_are_wanted():
    assert videos.wanted(
        [
            ("a1", "House View: tap a room #homeassistant #shorts"),
            ("b2", "Reef tank feeding time"),
            ("a1", "House View: tap a room (again)"),
            ("", "House View without an id"),
            ("c3", "A year in 15 s — HOUSE-VIEW"),
            ("d4", "#HouseView #shorts"),
            ("e5", "Your home in 3D #houseview"),
        ]
    ) == [
        ("a1", "House View: tap a room"),
        ("c3", "A year in 15 s — HOUSE-VIEW"),
        ("d4", "#HouseView #shorts"),
        ("e5", "Your home in 3D"),
    ]


def test_the_best_source_comes_first(monkeypatch):
    monkeypatch.setattr(videos.shutil, "which", lambda name: None)
    assert [(name, whole) for name, whole, _ in videos.sources({})] == [("the feeds of the channel", False)]
    monkeypatch.setattr(videos.shutil, "which", lambda name: "/usr/bin/yt-dlp")
    assert [(name, whole) for name, whole, _ in videos.sources({"YOUTUBE_API_KEY": "KEY"})] == [
        ("the YouTube API", True),
        ("yt-dlp", True),
        ("the feeds of the channel", False),
    ]


def test_the_first_source_that_answers_is_believed(monkeypatch, capsys):
    monkeypatch.setattr(videos.shutil, "which", lambda name: "/usr/bin/yt-dlp")
    asked = []

    def api(kind, key):
        asked.append(("api", kind, key))
        return [("a1", "House View one")] if kind == "long" else []

    monkeypatch.setattr(videos, "from_api", api)
    assert videos.channel_videos({"YOUTUBE_API_KEY": "KEY"}) == (
        {"long": [("a1", "House View one")], "shorts": []},
        True,
        "the YouTube API",
    )
    assert asked == [("api", "long", "KEY"), ("api", "shorts", "KEY")]

    # the API is refused, yt-dlp finds nothing of the project: the feeds are asked
    def refused(kind, key):
        raise urllib.error.URLError("quota")

    monkeypatch.setattr(videos, "from_api", refused)
    monkeypatch.setattr(videos, "from_ytdlp", lambda kind: [("b2", "Reef tank")])
    monkeypatch.setattr(videos, "from_feed", lambda kind: [("s1", "House View short")] if kind == "shorts" else [])
    assert videos.channel_videos({"YOUTUBE_API_KEY": "KEY"}) == (
        {"long": [], "shorts": [("s1", "House View short")]},
        False,
        "the feeds of the channel",
    )
    out = capsys.readouterr().out
    assert "the YouTube API: <urlopen error quota>" in out
    assert "yt-dlp: no video of the project found" in out


def test_no_answer_is_told_from_an_empty_one(monkeypatch):
    monkeypatch.setattr(videos.shutil, "which", lambda name: "/usr/bin/yt-dlp")

    def crashed(kind):
        raise subprocess.CalledProcessError(1, "yt-dlp")

    def garbled(kind):
        raise ElementTree.ParseError("not a feed")

    monkeypatch.setattr(videos, "from_ytdlp", crashed)
    monkeypatch.setattr(videos, "from_feed", garbled)
    assert videos.channel_videos({}) is None
    # the feeds answer, with nothing of the project: an answer, which will empty nothing
    monkeypatch.setattr(videos, "from_feed", lambda kind: [])
    assert videos.channel_videos({}) == ({"long": [], "shorts": []}, False, "the feeds of the channel")


README = """# House View

## Overview

Text.

<!-- videos:start -->
<!-- videos:end -->

## Installation
"""


def test_the_section_lies_between_its_markers():
    assert videos.block("no marker") is None
    assert videos.block("<!-- videos:start --> never closed") is None
    start, end = videos.block(README)
    assert README[start:end] == "\n"


def test_the_section_lists_long_videos_and_shorts_apart():
    found = {
        "long": [("L1", "House View: the tour")],
        "shorts": [("S1", "House View [beta]: koi"), ("S2", "House View: rain")],
    }
    text = videos.section("fr", found)
    assert text.splitlines() == [
        videos.NOTE,
        "## Vidéos",
        "",
        "Sur la [chaîne YouTube](https://www.youtube.com/@elwinmage) du projet.",
        "",
        "### Vidéos longues",
        "",
        "- [House View: the tour](https://youtu.be/L1)",
        "",
        "### Shorts",
        "",
        "- [House View \\[beta\\]: koi](https://www.youtube.com/shorts/S1)",
        "- [House View: rain](https://www.youtube.com/shorts/S2)",
    ]
    assert text.endswith("\n")
    # a kind without a video has no heading; a language that has no text of its own reads in English
    only = videos.section("xx", {"long": [], "shorts": [("S1", "House View: koi")]})
    assert "## Videos" in only
    assert "### Shorts" in only
    assert "Long videos" not in only
    assert videos.section("en", {"long": [], "shorts": []}) == ""


def test_a_readme_is_written_again_and_read_back():
    found = {
        "long": [("L1", "House View: the tour")],
        "shorts": [("S1", "House View [beta]: koi"), ("S-2_x", "House View: rain")],
    }
    text = videos.rewrite(README, "en", found)
    assert text.startswith("# House View\n\n## Overview\n\nText.\n\n<!-- videos:start -->\n")
    assert text.endswith("\n<!-- videos:end -->\n\n## Installation\n")
    assert "## Videos" in text
    assert videos.listed(text) == found
    assert videos.rewrite(text, "en", found) == text  # written twice, it does not change
    assert videos.rewrite("no marker", "en", found) is None
    assert videos.listed("no marker") == {"long": [], "shorts": []}
    # emptied, the section leaves the markers alone in the file
    assert videos.rewrite(text, "en", {"long": [], "shorts": []}) == README


def test_what_is_listed_is_never_emptied_by_an_empty_answer():
    kept = {"long": [("L1", "old tour")], "shorts": [("S1", "old koi"), ("S2", "old rain")]}
    found = {"long": [], "shorts": [("S3", "new"), ("S1", "koi, renamed")]}
    # the whole channel was read: its shorts are the list (one left the channel, one was renamed); no long video was
    # found, which is not believed
    assert videos.merged(found, kept, True) == {
        "long": [("L1", "old tour")],
        "shorts": [("S3", "new"), ("S1", "koi, renamed")],
    }
    # the latest videos only: they come first, what was listed stays
    assert videos.merged(found, kept, False) == {
        "long": [("L1", "old tour")],
        "shorts": [("S3", "new"), ("S1", "koi, renamed"), ("S2", "old rain")],
    }


def home(tmp_path, monkeypatch):
    """A repository of make-believe: the English README, a French one, and one without markers."""
    (tmp_path / "doc" / "fr").mkdir(parents=True)
    (tmp_path / "doc" / "xx").mkdir()
    (tmp_path / "README.md").write_text(README, encoding="utf-8")
    (tmp_path / "doc" / "fr" / "README.fr.md").write_text(README, encoding="utf-8")
    (tmp_path / "doc" / "xx" / "README.xx.md").write_text("# no markers here\n", encoding="utf-8")
    monkeypatch.setattr(videos, "ROOT", tmp_path)
    monkeypatch.setattr(videos.shutil, "which", lambda name: None)


def test_main_writes_every_readme(tmp_path, monkeypatch, capsys):
    home(tmp_path, monkeypatch)
    assert [(path.name, lang) for path, lang in videos.readmes()] == [
        ("README.md", "en"),
        ("README.fr.md", "fr"),
        ("README.xx.md", "xx"),
    ]
    feeds = {
        "long": [("L1", "House View: the tour")],
        "shorts": [("S1", "House View: koi #shorts"), ("R1", "Reef tank")],
    }
    monkeypatch.setattr(videos, "from_feed", lambda kind: feeds[kind])
    assert videos.main({}) == 0
    out = capsys.readouterr().out
    assert "doc/xx/README.xx.md: no markers, left alone" in out
    assert "1 long videos and 1 shorts (from the feeds of the channel): 2 README written again" in out
    english = (tmp_path / "README.md").read_text(encoding="utf-8")
    french = (tmp_path / "doc" / "fr" / "README.fr.md").read_text(encoding="utf-8")
    assert "### Long videos\n\n- [House View: the tour](https://youtu.be/L1)\n" in english
    assert "### Shorts\n\n- [House View: koi](https://www.youtube.com/shorts/S1)\n" in french
    assert "## Vidéos" in french
    assert (tmp_path / "doc" / "xx" / "README.xx.md").read_text(encoding="utf-8") == "# no markers here\n"
    # the next day the feed holds a new short and no longer the old one: both are listed, the new one first
    feeds["shorts"] = [("S2", "House View: rain")]
    assert videos.main({}) == 0
    assert (
        "- [House View: rain](https://www.youtube.com/shorts/S2)\n- [House View: koi](https://www.youtube.com/shorts/S1)\n"
        in (tmp_path / "README.md").read_text(encoding="utf-8")
    )
    # and nothing is written when nothing changed
    capsys.readouterr()
    assert videos.main({}) == 0
    assert "0 README written again" in capsys.readouterr().out


def test_main_leaves_the_readmes_alone_when_nobody_answers(tmp_path, monkeypatch, capsys):
    home(tmp_path, monkeypatch)

    def down(kind):
        raise urllib.error.URLError("no network")

    monkeypatch.setattr(videos, "from_feed", down)
    assert videos.main({}) == 1
    assert "left as they are" in capsys.readouterr().out
    assert (tmp_path / "README.md").read_text(encoding="utf-8") == README


def test_every_readme_of_the_repository_has_the_markers_and_its_language():
    files = videos.readmes()
    assert len(files) == 8
    for path, lang in files:
        assert lang in videos.TEXTS, path
        assert videos.block(path.read_text(encoding="utf-8")) is not None, path
