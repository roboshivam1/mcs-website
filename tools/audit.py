"""Check the built site (dist/) for the things that quietly go wrong: broken links and anchors, missing
titles and descriptions, link previews, alt text, heading order, duplicate ids, unlabelled buttons.

    python3 tools/audit.py          (after python3 build.py)

No browser needed. Prints problems in plain words, and exits 1 if there are any."""
from __future__ import annotations

import re
import sys
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / "dist"


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.links: list[str] = []
        self.title = ""
        self.meta: dict[str, str] = {}
        self.lang = ""
        self.heads: list[int] = []
        self.imgs_no_alt = 0
        self.empty_controls: list[str] = []
        self._in_title = False
        self._stack: list[tuple[str, dict, list[str]]] = []

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "html":
            self.lang = a.get("lang", "")
        if tag == "title":
            self._in_title = True
        if tag == "meta":
            key = a.get("name") or a.get("property")
            if key:
                self.meta[key] = a.get("content", "")
        if tag == "a" and "href" in a:
            self.links.append(a["href"])
        if tag == "img" and "alt" not in a:
            self.imgs_no_alt += 1
        if re.fullmatch(r"h[1-6]", tag):
            self.heads.append(int(tag[1]))
        if tag in ("a", "button"):
            self._stack.append((tag, a, []))
        if tag in ("img", "svg") and self._stack:
            if a.get("alt") or a.get("aria-label"):
                self._stack[-1][2].append("x")

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag in ("a", "button") and self._stack and self._stack[-1][0] == tag:
            t, a, text = self._stack.pop()
            if not "".join(text).strip() and not a.get("aria-label") and not a.get("title") and "hidden" not in a:
                self.empty_controls.append(f"<{t} {' '.join(f'{k}={v!r}' for k, v in list(a.items())[:2])}>")

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        for _, _, text in self._stack:
            text.append(data)


def route(f: Path) -> str:
    r = "/" + str(f.relative_to(DIST)).replace("index.html", "")
    return r


def main() -> int:
    pages: dict[str, Page] = {}
    for f in sorted(DIST.rglob("*.html")):
        p = Page()
        p.feed(f.read_text(encoding="utf-8"))
        pages[route(f)] = p
    problems: dict[str, list[str]] = defaultdict(list)
    titles = Counter(p.title.strip() for p in pages.values())
    for r, p in pages.items():
        skip_seo = "styleguide" in r or r.startswith("/404")
        if not p.title.strip():
            problems[r].append("no <title>")
        elif titles[p.title.strip()] > 1 and not skip_seo:
            problems[r].append(f"title used on {titles[p.title.strip()]} pages: {p.title.strip()!r}")
        d = p.meta.get("description", "")
        if not skip_seo and not 40 <= len(d) <= 200:
            problems[r].append(f"description is {len(d)} characters (aim for 50 to 160)")
        for k in ("og:title", "og:description", "og:image"):
            if not skip_seo and not p.meta.get(k):
                problems[r].append(f"no {k} (link previews on WhatsApp)")
        if not p.lang:
            problems[r].append("no lang on <html>")
        if p.heads.count(1) != 1:
            problems[r].append(f"{p.heads.count(1)} <h1> headings (want exactly one)")
        for a, b in zip(p.heads, p.heads[1:]):
            if b > a + 1:
                problems[r].append(f"heading jumps from h{a} to h{b}")
                break
        if p.imgs_no_alt:
            problems[r].append(f"{p.imgs_no_alt} image(s) with no alt")
        dup = [i for i, n in Counter(p.ids).items() if n > 1]
        if dup:
            problems[r].append(f"duplicate id(s): {', '.join(dup[:5])}")
        for c in p.empty_controls[:3]:
            problems[r].append(f"a link or button with no words a screen reader can read: {c}")
        for href in p.links:
            if href.startswith(("http", "mailto:", "tel:", "data:", "javascript:")) or href.startswith("/assets/") or href.startswith("/calendar/"):
                continue
            path, _, frag = href.partition("#")
            path = path.split("?")[0]
            target = r if not path else path
            if not target.endswith("/") and not target.endswith(".html") and "." not in target.rsplit("/", 1)[-1]:
                target += "/"
            if target not in pages and not (DIST / target.lstrip("/")).exists():
                problems[r].append(f"broken link: {href}")
            elif frag and target in pages and frag not in pages[target].ids and frag not in ("top", "main"):
                problems[r].append(f"link to a missing spot on the page: {href}")
    robots = (DIST / "robots.txt").read_text() if (DIST / "robots.txt").exists() else ""
    print(f"Checked {len(pages)} pages. robots.txt: {'hidden from search' if 'Disallow: /' in robots else 'open to search'}")
    if not problems:
        print("No problems found.")
        return 0
    n = sum(len(v) for v in problems.values())
    print(f"{n} problem(s) on {len(problems)} page(s):\n")
    for r, xs in problems.items():
        print(r)
        for x in sorted(set(xs)):
            print("  -", x)
    return 1


if __name__ == "__main__":
    sys.exit(main())
