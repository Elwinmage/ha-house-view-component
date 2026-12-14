#!/usr/bin/env python3
"""Write the "Videos" section of the READMEs from the YouTube channel of the project.

The videos of the channel whose title names House View are listed in every README (README.md and
doc/*/README.*.md), the long ones and the shorts apart, between the two markers `<!-- videos:start -->` and
`<!-- videos:end -->`: nothing else of the files is touched, and a README without the markers is left alone. Move the
markers to move the section.

Where the list comes from, the first that answers:
1. the YouTube Data API, when YOUTUBE_API_KEY is set: the whole channel;
2. yt-dlp, when it is installed: the whole channel, without a key;
3. the public feeds of the channel: its fifteen latest long videos and its fifteen latest shorts only.

A list is never emptied by an answer that finds nothing, and the feeds only add to what the README already lists: a
video that left the channel then stays listed until a source that tells the whole channel says otherwise.

Run by .github/workflows/videos.yml (every day, after a release, or by hand). Exit code 1 when no source answered:
the READMEs are then left as they are.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Mapping
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]

CHANNEL_ID = "UCt_LL8k9sByNVVUt6QebVzA"  # https://www.youtube.com/@elwinmage
HANDLE = "@elwinmage"
CHANNEL_URL = f"https://www.youtube.com/{HANDLE}"
MATCH = "houseview"  # what the title of a video of the project holds, whatever its case, spaces and hyphens

KINDS = ("long", "shorts")
# YouTube keeps the uploads of a channel in playlists named after it: UULF… its long videos, UUSH… its shorts
PLAYLIST = {"long": "UULF" + CHANNEL_ID[2:], "shorts": "UUSH" + CHANNEL_ID[2:]}
TAB = {"long": "videos", "shorts": "shorts"}
LINK = {"long": "https://youtu.be/{id}", "shorts": "https://www.youtube.com/shorts/{id}"}

API = "https://www.googleapis.com/youtube/v3/playlistItems"
FEED = "https://www.youtube.com/feeds/videos.xml"
ATOM = "{http://www.w3.org/2005/Atom}"
YT = "{http://www.youtube.com/xml/schemas/2015}"

START = "<!-- videos:start -->"
END = "<!-- videos:end -->"
NOTE = "<!-- written by scripts/readme_videos.py from the YouTube channel: not to be edited by hand -->"
ENTRY = re.compile(r"^- \[(.*)\]\((?:https://youtu\.be/|https://www\.youtube\.com/(shorts)/)([\w-]+)\)$", re.M)

# heading of the section, of its two lists, and the line under the heading (`{url}`: the channel)
TEXTS = {
    "en": ("Videos", "Long videos", "Shorts", "From the [YouTube channel]({url}) of the project."),
    "fr": ("Vidéos", "Vidéos longues", "Shorts", "Sur la [chaîne YouTube]({url}) du projet."),
    "de": ("Videos", "Lange Videos", "Shorts", "Vom [YouTube-Kanal]({url}) des Projekts."),
    "es": ("Vídeos", "Vídeos largos", "Shorts", "En el [canal de YouTube]({url}) del proyecto."),
    "it": ("Video", "Video lunghi", "Shorts", "Dal [canale YouTube]({url}) del progetto."),
    "nl": ("Video's", "Lange video's", "Shorts", "Van het [YouTube-kanaal]({url}) van het project."),
    "pl": ("Filmy", "Długie filmy", "Shorts", "Z [kanału YouTube]({url}) projektu."),
    "pt": ("Vídeos", "Vídeos longos", "Shorts", "No [canal do YouTube]({url}) do projeto."),
}

type Video = tuple[str, str]  # (id, title)
type Videos = dict[str, list[Video]]  # by kind


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "house-view-readme-videos"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def read(url: str) -> bytes | None:
    """What an address answers; None when nothing is there (a channel without shorts has no playlist of them)."""
    try:
        return fetch(url)
    except urllib.error.HTTPError as err:
        if err.code == 404:
            return None
        raise


def from_api(kind: str, key: str) -> list[Video]:
    """Every video of a kind, by the YouTube Data API (fifty a page)."""
    videos: list[Video] = []
    page = ""
    while True:
        query = {"part": "snippet", "maxResults": 50, "playlistId": PLAYLIST[kind], "key": key}
        body = read(f"{API}?{urllib.parse.urlencode(query | ({'pageToken': page} if page else {}))}")
        if body is None:
            return videos
        doc = json.loads(body)
        for item in doc.get("items", []):
            snippet = item.get("snippet", {})
            videos.append((snippet.get("resourceId", {}).get("videoId", ""), snippet.get("title", "")))
        page = doc.get("nextPageToken", "")
        if not page:
            return videos


def from_ytdlp(kind: str) -> list[Video]:
    """Every video of a kind, as yt-dlp reads the tab of the channel (one line each: id, tab, title)."""
    done = subprocess.run(
        ["yt-dlp", "--flat-playlist", "--print", "%(id)s\t%(title)s", f"{CHANNEL_URL}/{TAB[kind]}"],
        capture_output=True,
        text=True,
        timeout=600,
        check=True,
    )
    return [(vid, title) for vid, _, title in (line.partition("\t") for line in done.stdout.splitlines())]


def from_feed(kind: str) -> list[Video]:
    """The fifteen latest videos of a kind, from the public feed of their playlist."""
    body = read(f"{FEED}?playlist_id={PLAYLIST[kind]}")
    if body is None:
        return []
    entries = ElementTree.fromstring(body).iter(f"{ATOM}entry")
    return [(entry.findtext(f"{YT}videoId", ""), entry.findtext(f"{ATOM}title", "")) for entry in entries]


def wanted(videos: list[Video]) -> list[Video]:
    """The videos of the project among those of the channel, each once, their title without its trailing hashtags."""
    kept: list[Video] = []
    seen: set[str] = set()
    for vid, title in videos:
        if not vid or vid in seen or MATCH not in re.sub(r"[\s_-]+", "", title.lower()):
            continue
        seen.add(vid)
        kept.append((vid, re.sub(r"(\s*#\w+)+\s*$", "", title).strip() or title.strip()))
    return kept


def sources(env: Mapping[str, str]) -> list[tuple[str, bool, Callable[[str], list[Video]]]]:
    """Where the list can come from, the best first: its name, whether it tells the whole channel, how to ask."""
    found: list[tuple[str, bool, Callable[[str], list[Video]]]] = []
    key = env.get("YOUTUBE_API_KEY", "")
    if key:
        found.append(("the YouTube API", True, lambda kind: from_api(kind, key)))
    if shutil.which("yt-dlp"):
        found.append(("yt-dlp", True, from_ytdlp))
    found.append(("the feeds of the channel", False, from_feed))
    return found


def channel_videos(env: Mapping[str, str]) -> tuple[Videos, bool, str] | None:
    """The videos of the project by kind, whether the whole channel was read, and who answered; None: nobody did."""
    answered = None
    for name, whole, ask in sources(env):
        try:
            videos = {kind: wanted(ask(kind)) for kind in KINDS}
        except (OSError, ValueError, subprocess.SubprocessError, ElementTree.ParseError) as err:
            print(f"{name}: {err}")
            continue
        if any(videos.values()):
            return videos, whole, name
        # (an answer that finds nothing may be a wrong one: the next source is asked, and nothing is emptied)
        print(f"{name}: no video of the project found")
        answered = ({kind: [] for kind in KINDS}, False, name)
    return answered


def block(text: str) -> tuple[int, int] | None:
    """Where the section lies in a README: from the end of the first marker to the start of the second."""
    start = text.find(START)
    end = text.find(END, start + len(START)) if start >= 0 else -1
    return (start + len(START), end) if end >= 0 else None


def listed(text: str) -> Videos:
    """The videos a README already lists."""
    videos: Videos = {kind: [] for kind in KINDS}
    span = block(text)
    for shorts, vid, title in (
        (m.group(2), m.group(3), m.group(1)) for m in ENTRY.finditer(text[span[0] : span[1]] if span else "")
    ):
        videos["shorts" if shorts else "long"].append((vid, title.replace("\\[", "[").replace("\\]", "]")))
    return videos


def merged(found: Videos, kept: Videos, whole: bool) -> Videos:
    """
    What the READMEs will list. A kind the whole channel was read for is what was found, unless nothing was (an
    empty answer never empties a list); otherwise what was found comes first, then what was already listed.
    """
    videos: Videos = {}
    for kind in KINDS:
        ids = {vid for vid, _ in found[kind]}
        videos[kind] = (
            found[kind] if whole and found[kind] else found[kind] + [v for v in kept[kind] if v[0] not in ids]
        )
    return videos


def section(lang: str, videos: Videos) -> str:
    """The section in a language: nothing at all while there is no video."""
    if not any(videos.values()):
        return ""
    title, long, shorts, intro = TEXTS.get(lang, TEXTS["en"])
    lines = [NOTE, f"## {title}", "", intro.format(url=CHANNEL_URL), ""]
    for kind, heading in (("long", long), ("shorts", shorts)):
        if not videos[kind]:
            continue
        lines += [f"### {heading}", ""]
        lines += [
            f"- [{name.replace('[', '\\[').replace(']', '\\]')}]({LINK[kind].format(id=vid)})"
            for vid, name in videos[kind]
        ]
        lines.append("")
    return "\n".join(lines)


def rewrite(text: str, lang: str, videos: Videos) -> str | None:
    """A README with its section written again; None when it has no markers."""
    span = block(text)
    if span is None:
        return None
    return f"{text[: span[0]]}\n{section(lang, videos)}{text[span[1] :]}"


def readmes() -> list[tuple[Path, str]]:
    """The READMEs and their language: the English one at the root, the others in doc/<language>/."""
    return [
        (ROOT / "README.md", "en"),
        *((path, path.parent.name) for path in sorted((ROOT / "doc").glob("*/README.*.md"))),
    ]


def main(env: Mapping[str, str] = os.environ) -> int:
    answer = channel_videos(env)
    if answer is None:
        print("the videos of the channel could not be listed: the READMEs are left as they are")
        return 1
    found, whole, source = answer
    files = readmes()
    videos = merged(found, listed(files[0][0].read_text(encoding="utf-8")), whole)
    changed = 0
    for path, lang in files:
        text = path.read_text(encoding="utf-8")
        new = rewrite(text, lang, videos)
        if new is None:
            print(f"{path.relative_to(ROOT)}: no markers, left alone")
        elif new != text:
            path.write_text(new, encoding="utf-8")
            changed += 1
    count = f"{len(videos['long'])} long videos and {len(videos['shorts'])} shorts"
    print(f"{count} (from {source}): {changed} README written again")
    return 0


if __name__ == "__main__":
    sys.exit(main())
