"""Malviya Convent School website: static site generator.

    python build.py                 build into dist/ (preview: not indexed by search engines)
    python build.py --production    build for mcsjaipur.com (indexable)
    python build.py serve           build, serve on http://localhost:8000, rebuild on every change

    python build.py check           check the content only, and list any problems

Content (content/, checked by content_model.py) + templates (templates/) + assets (assets/, brand/) -> dist/
Set SITE_TODAY=2026-12-24 to build the site as it will look on another day.
"""
from __future__ import annotations

import argparse
import hashlib
import http.server
import os
import re
import shutil
import socketserver
import sys
import threading
import time
from fractions import Fraction
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

import calendar
import datetime as dt

import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined, select_autoescape

from content_model import Content, ContentError, describe_classes, load_content

ROOT = Path(__file__).resolve().parent
CONTENT = ROOT / "content"
TEMPLATES = ROOT / "templates"
ASSETS = ROOT / "assets"
BRAND = ROOT / "brand"
OUT = ROOT / "dist"
PHOTO_DIR = CONTENT / "photos"
PHOTO_EXT = (".jpg", ".jpeg", ".png", ".webp", ".avif")

BRAND_FILES = {
    "assets/logo/crest/mcs-crest.png": "img/crest.png",
    "assets/logo/mcs-crest-solid-white.svg": "img/crest-white.svg",
    "assets/logo/prayaas-wordmark.svg": "img/prayaas.svg",
    "assets/devices/buta.svg": "img/buta.svg",
    "assets/devices/jharokha-portrait-mask.svg": "img/jk-mask.svg",
    "assets/devices/jharokha-portrait-arch-haldi.svg": "img/jk-arch-haldi.svg",
    "assets/devices/jharokha-portrait-arch-chuna.svg": "img/jk-arch-chuna.svg",
    "assets/patterns/jaal-watermark-on-neel.svg": "img/jaal-neel.svg",
    "assets/patterns/jaal-watermark-on-chuna.svg": "img/jaal-chuna.svg",
    "assets/patterns/band-haldi-on-neel.svg": "img/band-haldi.svg",
}


# ----------------------------------------------------------------------------- content

def load_yaml(name: str) -> dict:
    return yaml.safe_load((CONTENT / name).read_text(encoding="utf-8")) or {}


PHOTO_WIDTHS = (480, 800, 1200, 1600, 2400)


class Photos:
    """Photo slots by ID. A slot shows the file content/photos/<ID>.* if present, else a placeholder.
    Each photo is made into smaller WebP copies (480 to 2400 pixels wide), so a phone downloads a
    phone-sized picture, plus one JPEG for anything that can't show WebP."""

    def __init__(self, registry: dict):
        self.registry = registry
        self.used: set[str] = set()
        self.missing: set[str] = set()
        self.made: dict[str, dict] = {}
        self.bytes_in = self.bytes_out = 0

    def _make(self, pid: str, f: Path) -> dict:
        from PIL import Image, ImageOps
        dest = OUT / "photos"
        dest.mkdir(parents=True, exist_ok=True)
        with Image.open(f) as im:
            im = ImageOps.exif_transpose(im)
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") and "transparency" in im.info or im.mode == "RGBA" else "RGB")
            w, h = im.size
            widths = [x for x in PHOTO_WIDTHS if x < w] + [min(w, PHOTO_WIDTHS[-1])]
            srcset = []
            for x in sorted(set(widths)):
                out = dest / f"{pid}-{x}.webp"
                im.resize((x, round(h * x / w)), Image.LANCZOS).save(out, "WEBP", quality=74, method=5)
                srcset.append(f"/photos/{out.name} {x}w")
                self.bytes_out += out.stat().st_size if x == 960 else 0
            fx = min(w, 1600)
            fallback = dest / f"{pid}.jpg"
            im.convert("RGB").resize((fx, round(h * fx / w)), Image.LANCZOS).save(fallback, "JPEG", quality=82, optimize=True, progressive=True)
        self.bytes_in += f.stat().st_size
        return {"src": f"/photos/{fallback.name}", "srcset": ", ".join(srcset), "w": w, "h": h}

    def __call__(self, pid: str) -> dict:
        if pid not in self.registry:
            raise KeyError(f"Unknown photo ID {pid!r}: add it to content/photos.yaml (and the inputs list)")
        self.used.add(pid)
        spec = self.registry[pid]
        ratio = float(Fraction(str(spec.get("ratio", "4/3"))))
        made = None
        for ext in PHOTO_EXT:
            f = PHOTO_DIR / f"{pid}{ext}"
            if f.exists():
                if pid not in self.made:
                    self.made[pid] = self._make(pid, f)
                made = self.made[pid]
                break
        if made is None:
            self.missing.add(pid)
        return {"id": pid, "src": made["src"] if made else None, "srcset": made["srcset"] if made else "",
                "w": made["w"] if made else 0, "h": made["h"] if made else 0,
                "caption": spec["caption"], "alt": (spec.get("alt") or spec["caption"]) if made else spec["caption"],
                "ratio": ratio, "frame": spec.get("frame", "plain"),
                "focus": spec.get("focus", "")}


# ----------------------------------------------------------------------------- rendering

def fingerprint(rel: str) -> str:
    f = OUT / "assets" / rel
    h = hashlib.sha1(f.read_bytes()).hexdigest()[:8] if f.exists() else "dev"
    return f"/assets/{rel}?v={h}"


def hand_scans() -> dict:
    """Scans of the council's handwriting, by key: content/gymkhana/hand/<key>.png and so on."""
    folder = CONTENT / "gymkhana" / "hand"
    found = {}
    if folder.is_dir():
        for f in folder.iterdir():
            if f.suffix.lower() in (".png", ".webp", ".svg"):
                dest = OUT / "gymkhana-hand" / f.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dest)
                found[f.stem] = f"/gymkhana-hand/{f.name}"
    return found


def site_today() -> dt.date:
    """The day the site is built for. The live site rebuilds every night, so the Today strip stays true."""
    if os.environ.get("SITE_TODAY"):
        return dt.date.fromisoformat(os.environ["SITE_TODAY"])
    return dt.datetime.now(ZoneInfo("Asia/Kolkata")).date()


def make_env(site: dict, school: dict, photos: Photos, content: Content, production: bool) -> Environment:
    env = Environment(loader=FileSystemLoader(TEMPLATES), autoescape=select_autoescape(["html", "j2"]),
                      undefined=StrictUndefined, trim_blocks=True, lstrip_blocks=True)
    number = site["whatsapp"]["number"]

    def wa(text: str | None = None) -> str:
        """WhatsApp click-to-chat link to the school's number, with the message typed in."""
        return f"https://wa.me/{number}" + (f"?text={quote(text)}" if text else "")

    def month_grid(year: int, month: int) -> list[list[int]]:
        """Weeks of a month, Monday first; 0 = a day from the next or previous month."""
        return calendar.Calendar(firstweekday=0).monthdayscalendar(year, month)

    def as_date(value) -> dt.date:
        return value if isinstance(value, dt.date) else dt.date.fromisoformat(str(value))

    def datefmt(value, fmt: str = "%-d %B %Y") -> str:
        return as_date(value).strftime(fmt)

    env.globals.update(site=site, school=school, photo=photos, wa=wa, asset=fingerprint,
                       production=production, year=time.strftime("%Y"), month_grid=month_grid,
                       month_name=lambda m: calendar.month_name[m], today=site_today(), content=content)
    def pairs(items, a: str, b: str) -> list[tuple]:
        """[(item.a, item.b)] for the macros that take label/value pairs."""
        return [(getattr(i, a), getattr(i, b)) for i in items]

    def tilt(seed, spread: float = 2.0) -> str:
        """A small rotation that is the same on every build: '-1.5deg'. Paper on the Gymkhana board."""
        n = int(hashlib.sha1(str(seed).encode()).hexdigest()[:4], 16) % 9 - 4
        return f"{n * spread / 4:.2f}deg"

    env.filters.update(datefmt=datefmt, as_date=as_date, classes_label=describe_classes, pairs=pairs, tilt=tilt)
    env.tests["devanagari"] = lambda s: any("\u0900" <= c <= "\u097f" for c in str(s))
    return env


def route_for(template: Path) -> Path:
    """pages/index.html.j2 -> index.html, pages/about.html.j2 -> about/index.html,
    pages/about/index.html.j2 -> about/index.html, pages/about/leadership.html.j2 -> about/leadership/index.html."""
    rel = template.relative_to(TEMPLATES / "pages")
    name = rel.name.removesuffix(".html.j2")
    folder = rel.parent
    if name == "404":
        return folder / "404.html"
    return folder / "index.html" if name == "index" else folder / name / "index.html"


def url_for(route: Path) -> str:
    """about/leadership/index.html -> /about/leadership/"""
    if route.name == "404.html":
        return "/404"
    parent = str(route.parent)
    return "/" if parent == "." else f"/{parent}/"


def collection_pages(content: Content):
    """(template, route, extra context) for every page made from content: one per notice, and so on."""
    for n in content.notices:
        yield "collections/notice.html.j2", Path("notices") / n.slug / "index.html", {"notice": n}
    for a in content.albums:
        yield "collections/album.html.j2", Path("life") / "albums" / a.slug / "index.html", {"album": a}
    for k in content.clubs:
        yield "collections/club.html.j2", Path("gymkhana") / "clubs" / k.slug / "index.html", {"club": k}
    for e in content.gym_events:
        yield "collections/gym_event.html.j2", Path("gymkhana") / "events" / e.slug / "index.html", {"event": e}
    for pr in content.projects:
        yield "collections/gym_project.html.j2", Path("gymkhana") / "projects" / pr.slug / "index.html", {"project": pr}


def ics_fold(lines: list[str]) -> str:
    """Join calendar lines, folding any longer than 75 bytes as the calendar format asks."""
    out = []
    for line in lines:
        chunk, size = "", 0
        for ch in line:
            n = len(ch.encode("utf-8"))
            if size + n > (75 if not out or chunk or size else 74) and chunk:
                out.append(chunk)
                chunk, size = " ", 1
            chunk += ch
            size += n
        out.append(chunk)
    return "\r\n".join(out) + "\r\n"


def ics_escape(s: str) -> str:
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def write_calendar(content: Content, site: dict) -> None:
    """calendar/mcs.ics: the school calendar, for "Add to my phone". Phones that subscribe get updates."""
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Malviya Convent School//Website//EN",
             "CALSCALE:GREGORIAN", "METHOD:PUBLISH", f"X-WR-CALNAME:{ics_escape(site['name'])}",
             "X-WR-TIMEZONE:Asia/Kolkata", "REFRESH-INTERVAL;VALUE=DURATION:P1D"]
    for e in content.events:
        uid = f"{e.date:%Y%m%d}-{re.sub(r'[^a-z0-9]+', '-', e.title.lower()).strip('-')}@{site['domain']}"
        desc = describe_classes(e.classes) + (f". Details: https://{site['domain']}{content.notice(e.notice).url}" if e.notice else "")
        lines += ["BEGIN:VEVENT", f"UID:{uid}", f"DTSTAMP:{stamp}", f"DTSTART;VALUE=DATE:{e.date:%Y%m%d}",
                  f"DTEND;VALUE=DATE:{e.last + dt.timedelta(days=1):%Y%m%d}", f"SUMMARY:{ics_escape(e.title)}",
                  f"DESCRIPTION:{ics_escape(desc)}"] + ([f"LOCATION:{ics_escape(e.where)}"] if e.where else []) + ["END:VEVENT"]
    lines.append("END:VCALENDAR")
    out = OUT / "calendar" / "mcs.ics"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(ics_fold(lines), encoding="utf-8")


def write_gym_calendar(content: Content, site: dict) -> None:
    """calendar/gymkhana.ics: every dated Gymkhana event, to subscribe to. calendar/gymkhana/<event>.ics: one each."""
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    head = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Malviya Convent School//Gymkhana//EN", "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH"]
    def vevent(e) -> list[str]:
        club = content.club_or_none(e.club)
        desc = " · ".join(x for x in [club.name if club else "MCS Gymkhana", e.summary,
                                       f"https://{site['domain']}{e.url}"] if x)
        return ["BEGIN:VEVENT", f"UID:{e.slug}@gymkhana.{site['domain']}", f"DTSTAMP:{stamp}",
                f"DTSTART:{e.utc('start'):%Y%m%dT%H%M%SZ}", f"DTEND:{e.utc('end'):%Y%m%dT%H%M%SZ}",
                f"SUMMARY:{ics_escape(e.title)}", f"DESCRIPTION:{ics_escape(desc)}",
                f"URL:https://{site['domain']}{e.url}"] + ([f"LOCATION:{ics_escape(e.where)}"] if e.where else []) + ["END:VEVENT"]
    dated = [e for e in content.gym_events if not e.month_only]
    folder = OUT / "calendar" / "gymkhana"
    folder.mkdir(parents=True, exist_ok=True)
    feed = head + ["X-WR-CALNAME:MCS Gymkhana", "X-WR-TIMEZONE:Asia/Kolkata", "REFRESH-INTERVAL;VALUE=DURATION:P1D"]
    for e in dated:
        feed += vevent(e)
        (folder / f"{e.slug}.ics").write_text(ics_fold(head + vevent(e) + ["END:VCALENDAR"]), encoding="utf-8")
    (OUT / "calendar" / "gymkhana.ics").write_text(ics_fold(feed + ["END:VCALENDAR"]), encoding="utf-8")


def copy_assets() -> None:
    if (CONTENT / "media").exists():
        shutil.copytree(CONTENT / "media", OUT / "media", dirs_exist_ok=True)
    dest = OUT / "assets"
    shutil.copytree(ASSETS, dest, dirs_exist_ok=True)
    shutil.copytree(BRAND / "assets" / "fonts", dest / "fonts", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("*.txt"))
    tokens = (BRAND / "tokens" / "tokens.css").read_text(encoding="utf-8")
    (dest / "css" / "tokens.css").write_text(tokens.replace("../assets/fonts/", "../fonts/"), encoding="utf-8")
    for src, rel in BRAND_FILES.items():
        (dest / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(BRAND / src, dest / rel)


# Characters always kept in every font, whatever the pages say today: so a word typed later still
# shows in the right font (letters, digits, punctuation, ₹, arrows, ticks).
ALWAYS = set(range(0x20, 0x7F)) | set(range(0xA0, 0x180)) | set(range(0x2010, 0x2028)) | set(range(0x2030, 0x203B)) | \
    {0x20B9, 0x2190, 0x2191, 0x2192, 0x2193, 0x2197, 0x2713, 0x2715, 0x25CF, 0x25B2, 0x25BC, 0x202F, 0x200C, 0x200D, 0x25CC, 0x2122, 0x2212}


def subset_fonts() -> None:
    """Trim every font to the characters the site uses. The Devanagari fonts carry thousands of glyphs
    (700 KB) for the few lines of Hindi on the site; trimmed, they're a small fraction of that. Runs on
    every build, so new Hindi text brings its letters with it."""
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError:
        print("fonttools isn't installed: fonts left at full size (pip install -r requirements.txt)")
        return
    used = set(ALWAYS)
    for f in list(OUT.rglob("*.html")) + list((OUT / "assets" / "js").glob("*.js")):
        text = f.read_text(encoding="utf-8")
        used |= {ord(ch) for ch in text}
        used |= {int(h, 16) for h in re.findall(r"\\u([0-9a-fA-F]{4})", text)}
    before = after = 0
    for font in (OUT / "assets" / "fonts").rglob("*.woff2"):
        before += font.stat().st_size
        tt = TTFont(font)
        keep = used & set(tt.getBestCmap())
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        opts.hinting = False
        opts.desubroutinize = True
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=keep)
        sub.subset(tt)
        if "fvar" in tt and "devanagari-devanagari" in font.name:
            # Hindi on the site is set at one width: pin it, and most of the font's size goes with it.
            from fontTools.varLib import instancer
            axes = {x.axisTag: x for x in tt["fvar"].axes}
            limits = {"wdth": 100} if "wdth" in axes else {}
            if "wght" in axes:
                limits["wght"] = (max(300, axes["wght"].minValue), min(800, axes["wght"].maxValue))
            try:
                tt = instancer.instantiateVariableFont(tt, limits)
            except Exception as e:  # a font the instancer can't handle stays variable, just trimmed
                print(f"  {font.name}: kept every width ({e})")
        tt.flavor = "woff2"
        tt.save(font)
        after += font.stat().st_size
    # The middle dot "·" borrowed from Source Serif (see base.css): a font of one character, not 120 KB.
    serif = OUT / "assets" / "fonts" / "source-serif-4-latin-standard-normal.woff2"
    if serif.exists():
        tt = TTFont(serif)
        if "fvar" in tt:
            from fontTools.varLib import instancer
            tt = instancer.instantiateVariableFont(tt, {a.axisTag: a.defaultValue for a in tt["fvar"].axes})
        opts = subset.Options()
        opts.flavor = "woff2"
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=[0xB7])
        sub.subset(tt)
        tt.flavor = "woff2"
        tt.save(OUT / "assets" / "fonts" / "mcs-sep.woff2")
    print(f"fonts trimmed to the characters in use: {before // 1024} KB -> {after // 1024} KB")


def shrink_images() -> None:
    """The crest PNG arrives at print size; the header shows it at 48 pixels."""
    try:
        from PIL import Image
    except ImportError:
        return
    f = OUT / "assets" / "img" / "crest.png"
    if f.exists():
        with Image.open(f) as im:
            im.load()
            if im.width > 200:
                im.thumbnail((192, 192), Image.LANCZOS)
                im.save(f, optimize=True)


def write_sitemap(routes: set[str], domain: str) -> None:
    """sitemap.xml for search engines: every built page except style guides and the 404."""
    urls = sorted(r for r in routes if "styleguide" not in r and not r.rstrip("/").endswith("404"))
    body = "".join(f"  <url><loc>https://{domain}{u}</loc></url>\n" for u in urls)
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                     '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + "</urlset>\n")


def write_meta_files(production: bool, domain: str = "") -> None:
    robots = (f"User-agent: *\nAllow: /\nSitemap: https://{domain}/sitemap.xml\n" if production
              else "User-agent: *\nDisallow: /\n")
    (OUT / "robots.txt").write_text(robots)
    (OUT / "_headers").write_text(
        "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/photos/*\n  Cache-Control: public, max-age=604800\n"
        "/media/*\n  Cache-Control: public, max-age=604800\n"
        "/albums/*\n  Cache-Control: public, max-age=604800\n"
        "/calendar/*\n  Content-Type: text/calendar; charset=utf-8\n  Cache-Control: public, max-age=3600\n"
        "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
    )
    redirects = CONTENT / "redirects.txt"
    if redirects.exists():
        shutil.copy2(redirects, OUT / "_redirects")


def build(production: bool = False, quiet: bool = False) -> None:
    t0 = time.time()
    if not BRAND.exists():
        sys.exit("brand/ is missing: run `git submodule update --init`")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    copy_assets()
    site, school = load_yaml("site.yaml"), load_yaml("school.yaml")
    registry = load_yaml("photos.yaml")
    content = load_content(CONTENT, OUT, production, set(registry))
    photos = Photos(registry)
    env = make_env(site, school, photos, content, production)
    env.globals["hand_scans"] = hand_scans()
    jobs = [(f"pages/{t.relative_to(TEMPLATES / 'pages')}", route_for(t), {})
            for t in sorted((TEMPLATES / "pages").rglob("*.html.j2"))]
    jobs += list(collection_pages(content))
    env.globals["routes"] = {url_for(route) for _, route, _ in jobs}
    for template, route, extra in jobs:
        html = env.get_template(template).render(path=url_for(route), **extra)
        html = re.sub(r"\n\s*\n+", "\n", html)
        out = OUT / route
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(html, encoding="utf-8")
    pages = jobs
    write_calendar(content, site)
    write_gym_calendar(content, site)
    for folder, dest in (("kids-zone/audio", "kids-zone/audio"), ("disclosure", "disclosure")):
        if (CONTENT / folder).is_dir():
            shutil.copytree(CONTENT / folder, OUT / dest, dirs_exist_ok=True)
    write_meta_files(production, site["domain"])
    subset_fonts()
    shrink_images()
    if production:
        write_sitemap(env.globals["routes"], site["domain"])
    if not quiet:
        print(f"built {len(pages)} page(s) in {time.time() - t0:.2f}s -> {OUT.relative_to(ROOT)}/"
              f"  ({'production' if production else 'preview, not indexed'})")
        if content.drafts:
            print(f"{len(content.drafts)} Gymkhana draft(s) still waiting for the team to check: "
                  + ", ".join(content.drafts[:4]) + (" …" if len(content.drafts) > 4 else ""))
        if content.hidden_samples:
            print(f"{content.hidden_samples} sample item(s) left out of this production build")
        if photos.missing:
            print(f"photo slots still placeholders: {', '.join(sorted(photos.missing))}")


# ----------------------------------------------------------------------------- dev server

def snapshot() -> dict:
    files = {}
    for base in (CONTENT, TEMPLATES, ASSETS, BRAND / "tokens"):
        for f in base.rglob("*"):
            if f.is_file():
                files[f] = f.stat().st_mtime
    return files


def serve(port: int) -> None:
    build()

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(OUT), **kw)

        def log_message(self, *a):
            pass

    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("", port), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    print(f"serving http://localhost:{port}  (Ctrl+C to stop; edits rebuild automatically)")
    last = snapshot()
    try:
        while True:
            time.sleep(0.8)
            now = snapshot()
            if now != last:
                last = now
                try:
                    build(quiet=True)
                    print(time.strftime("%H:%M:%S"), "rebuilt")
                except ContentError as e:
                    print(e)
                except Exception as e:
                    print("build failed:", e)
    except KeyboardInterrupt:
        httpd.shutdown()


def gym_report() -> None:
    """`python3 build.py gym-check`: what the Gymkhana pages still need before launch, in plain words."""
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        c = load_content(CONTENT, Path(tmp), True, set(load_yaml("photos.yaml")))
    registry = load_yaml("photos.yaml")
    have = {f.stem for f in PHOTO_DIR.glob("*") if f.suffix.lower() in PHOTO_EXT} if PHOTO_DIR.exists() else set()
    todo: list[tuple[str, list[str]]] = []
    todo.append(("Drafts still to check (set draft: false when done)", c.drafts))
    gym_photos = sorted((pid for pid in registry if pid[0] in "GC" and pid not in have), key=lambda x: (x[0], int(x[1:])))
    todo.append(("Photos not in content/photos/ yet", [f"{pid}: {registry[pid]['caption']}" for pid in gym_photos]))
    todo.append(("Clubs with no captains", [k.name for k in c.clubs if not k.captains]))
    todo.append(("Clubs with no mentor", [k.name for k in c.clubs if not k.mentor]))
    cp = c.council_page
    todo.append(("Council mentors missing", [x.name for x in c.councils if not x.mentor] + ([] if cp and cp.overall_mentor else ["the whole Gymkhana (council.yaml)"])))
    todo.append(("Council (people.yaml) on the live site", [] if c.people and c.people.gymkhana_council else ["no names yet: the Council page says they're coming"]))
    g = c.gymkhana
    todo.append(("WhatsApp", [] if g and g.whatsapp else ["pages/gymkhana.yaml has no Gymkhana number: everything goes to the school's number"]))
    todo.append(("Upcoming events on the live site", [] if c.gym_upcoming(dt.date.today()) else ["none: Events says \"Nothing pinned up yet\""]))
    todo.append(("Projects on the live site", [] if c.projects else ["none: Projects says the wall is empty"]))
    todo.append(("Made by credits with no names", [cr.role for cr in (c.made_by.credits if c.made_by else []) if not cr.names]))
    scans = sorted(f.stem for f in (CONTENT / "gymkhana" / "hand").glob("*") if f.suffix.lower() in (".png", ".webp", ".svg")) if (CONTENT / "gymkhana" / "hand").exists() else []
    todo.append(("Handwriting scans", [] if scans else ["none yet: headings use the stand-in handwriting font"]))
    left = [(t, xs) for t, xs in todo if xs]
    print(f"Gymkhana launch check: {len(todo) - len(left)} of {len(todo)} done.\n")
    for title, xs in left:
        print(f"{title} ({len(xs)}):")
        for x in xs[:14]:
            print(f"  - {x}")
        if len(xs) > 14:
            print(f"  … and {len(xs) - 14} more")
        print()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", nargs="?", default="build", choices=["build", "serve", "check", "gym-check"])
    ap.add_argument("--production", action="store_true", help="indexable build for the live domain")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8000)))
    a = ap.parse_args()
    production = a.production or os.environ.get("SITE_ENV") == "production"
    try:
        if a.command == "serve":
            serve(a.port)
        elif a.command == "gym-check":
            gym_report()
        elif a.command == "check":
            import tempfile
            with tempfile.TemporaryDirectory() as tmp:
                c = load_content(CONTENT, Path(tmp), production, set(load_yaml("photos.yaml")))
            print(f"content is fine: {len(c.notices)} notices, {len(c.events)} events, {len(c.clubs)} clubs, "
                  f"{len(c.albums)} albums, {len(c.wall)} Wall of Prayaas week(s)")
        else:
            build(production=production)
    except ContentError as e:
        sys.exit(str(e))


if __name__ == "__main__":
    main()
