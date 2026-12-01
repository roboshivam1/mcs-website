"""Content model: what every content file may contain, checked before anything is built.

The school edits files in content/ (by hand now, through the CMS from step 10). Each kind of content has
a model below. Load errors are collected across all files and reported together in plain words, file by
file, so a typo in one notice never produces a half-built site.

    notices/   one Markdown file per notice: YYYY-MM-DD-short-name.md, details on top, text below
    events.yaml       the school calendar: events, holidays, breaks, PTMs, exams
    clubs/     one Markdown file per Gymkhana club
    gymkhana/events/  one Markdown file per Gymkhana event
    councils.yaml     the three Gymkhana councils, in display order
    people.yaml       leadership (with their messages in messages/) and the Gymkhana council
    albums/    one folder per album: album.yaml plus the photos
    results.yaml      board results per year
    numbers.yaml      the number tiles on Home
    wall.yaml         Wall of Prayaas, newest week first

Anything marked `sample: true` appears on preview builds only, never on mcsjaipur.com.
"""
from __future__ import annotations

import datetime as dt
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated, Literal

import yaml
from markdown_it import MarkdownIt
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, field_validator, model_validator

IMAGE_EXT = (".jpg", ".jpeg", ".png", ".webp", ".avif")
_md = MarkdownIt("commonmark", {"typographer": True}).enable(["table", "replacements", "smartquotes"])


def markdown(text: str) -> str:
    return _md.render(text or "").strip()


Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]


class Model(BaseModel):
    """Unknown fields are errors: a misspelt field name should not vanish silently."""
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# ----------------------------------------------------------------------------- classes

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
GROUPS = {  # filter chips on the notice board, in order
    "kids-zone": ("Kids Zone", []),
    "primary": ("I–V", ROMAN[0:5]),
    "middle": ("VI–VIII", ROMAN[5:8]),
    "secondary": ("IX–X", ROMAN[8:10]),
    "senior": ("XI–XII", ROMAN[10:12]),
}
CLASS_HINT = "use all, kids-zone, primary, middle, secondary, senior, or classes like X or XI"


def parse_classes(values: list[str]) -> list[str]:
    """Normalise a classes list to: ['all'] or a mix of 'kids-zone' and Roman numerals in order."""
    out: set[str] = set()
    for raw in values:
        v = str(raw).strip()
        key = v.lower().replace(" ", "-")
        if key in ("all", "all-classes"):
            return ["all"]
        if key in GROUPS:
            out.update(GROUPS[key][1] or ["kids-zone"])
            continue
        v = v.upper().removeprefix("CLASS").strip()
        if v.isdigit() and 1 <= int(v) <= 12:
            v = ROMAN[int(v) - 1]
        if v not in ROMAN:
            raise ValueError(f"{raw!r} is not a class: {CLASS_HINT}")
        out.add(v)
    order = ["kids-zone"] + ROMAN
    return sorted(out, key=order.index)


def describe_classes(classes: list[str]) -> str:
    """['IX','X','XI','XII'] -> 'IX–XII'; ['X'] -> 'Class X'; ['kids-zone','I'] -> 'Kids Zone, Class I'."""
    if classes == ["all"]:
        return "All classes"
    parts, run = [], []
    kz = "kids-zone" in classes
    nums = [ROMAN.index(c) for c in classes if c != "kids-zone"]
    for n in nums + [None]:
        if run and (n is None or n != run[-1] + 1):
            parts.append(ROMAN[run[0]] if len(run) == 1 else f"{ROMAN[run[0]]}–{ROMAN[run[-1]]}")
            run = []
        if n is not None:
            run.append(n)
    label = ", ".join(parts)
    if len(nums) == 1:
        label = "Class " + label
    elif nums:
        label = "Classes " + label
    return ", ".join(x for x in ["Kids Zone" if kz else "", label] if x)


def groups_for(classes: list[str]) -> list[str]:
    """Which notice-board chips a notice shows under."""
    if classes == ["all"]:
        return list(GROUPS)
    return [g for g, (_, members) in GROUPS.items()
            if (g == "kids-zone" and "kids-zone" in classes) or set(members) & set(classes)]


# ----------------------------------------------------------------------------- notices

class KeyDate(Model):
    date: dt.date
    label: Short


class Notice(Model):
    title: Short
    date: dt.date
    type: Literal["circular", "notice", "letter"]
    classes: list[str] = Field(min_length=1)
    summary: Annotated[str, StringConstraints(max_length=200)] = ""
    ref: str | None = None
    pinned_until: dt.date | None = None
    key_dates: list[KeyDate] = []
    sample: bool = False
    # filled by the loader
    slug: str = ""
    body: str = ""
    text: str = ""

    @field_validator("classes")
    @classmethod
    def _classes(cls, v):
        return parse_classes(v)

    @model_validator(mode="after")
    def _check(self):
        if self.pinned_until and self.pinned_until < self.date:
            raise ValueError("pinned_until is before the notice's own date")
        return self

    @property
    def url(self) -> str:
        return f"/notices/{self.slug}/"

    @property
    def type_label(self) -> str:
        return self.type.capitalize()

    @property
    def search_text(self) -> str:
        """Lower-case words the notice board's search box matches against."""
        return " ".join([self.title, self.summary, self.ref or "", self.classes_label, self.type, self.text]).lower()

    @property
    def classes_label(self) -> str:
        return describe_classes(self.classes)

    @property
    def groups(self) -> list[str]:
        return groups_for(self.classes)

    def pinned_on(self, day: dt.date) -> bool:
        return bool(self.pinned_until) and self.date <= day <= self.pinned_until

    def is_new(self, day: dt.date) -> bool:
        return 0 <= (day - self.date).days <= 7

    def row(self, day: dt.date) -> dict:
        """The shape the notice_row / notice_pinned macros take."""
        return {"date": self.date, "type": self.type_label, "classes": self.classes_label, "title": self.title,
                "summary": self.summary, "ref": self.ref, "new": self.is_new(day), "href": self.url}


# ----------------------------------------------------------------------------- calendar

class Event(Model):
    title: Short
    date: dt.date
    end: dt.date | None = None
    kind: Literal["event", "holiday", "break", "ptm", "exam"] = "event"
    time: str | None = None
    where: str | None = None
    classes: list[str] = ["all"]
    notice: str | None = None  # slug of the notice with the details
    sample: bool = False

    @field_validator("classes")
    @classmethod
    def _classes(cls, v):
        return parse_classes(v)

    @model_validator(mode="after")
    def _check(self):
        if self.end and self.end < self.date:
            raise ValueError("end is before date")
        return self

    @property
    def last(self) -> dt.date:
        return self.end or self.date

    @property
    def closes_school(self) -> bool:
        return self.kind in ("holiday", "break")

    def days(self):
        d = self.date
        while d <= self.last:
            yield d
            d += dt.timedelta(days=1)

    @property
    def when(self) -> str:
        if not self.end:
            return self.date.strftime("%-d %b")
        if self.end.month == self.date.month:
            return f"{self.date.day}–{self.end.strftime('%-d %b')}"
        return f"{self.date.strftime('%-d %b')} – {self.end.strftime('%-d %b')}"


# ----------------------------------------------------------------------------- gymkhana

HEX = Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")]

# The 13 club "rooms": the style of the top of each club's page. A new club picks one, or "plain".
ROOMS = ("blueprint", "terminal", "night-sky", "ledger", "dance-floor", "vinyl", "curtains", "paint",
         "film", "book", "kraft-leaves", "lighthouse", "podium", "plain")


class Council(Model):
    slug: Slug
    name: Short
    short: Short
    colour: HEX
    line: str = ""                     # one line about the council, for the About page and club lists
    secretary: str | None = None       # "First name, class"
    mentor: str | None = None


class Trophy(Model):
    title: Short                       # "Winners", "Best design"
    event: Short                       # "Inter-school RoboRace"
    year: int = Field(ge=2000, le=2100)
    medal: Literal["gold", "silver", "bronze", "award"] = "award"


ROMAN_N = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10, "XI": 11, "XII": 12}


class ClubDate(Model):
    when: Short                        # "19 DEC", "JAN", "Every term"
    title: Short
    note: str = ""


class Club(Model):
    name: Short
    council: Slug
    tagline: Annotated[str, StringConstraints(max_length=140)]
    short: Annotated[str, StringConstraints(max_length=40)] | None = None  # "robots and engineering", for small lists
    room: Literal[ROOMS] = "plain"     # the style of the top of the club's page
    motto: str | None = None
    photo: str | None = None          # a photo ID from photos.yaml
    instagram: str | None = None
    meets: str | None = None           # "Tue and Thu, after school"
    where: str | None = None           # "Robotics lab"
    who: str | None = None             # "Classes VI to XII"
    who_note: str | None = None        # "No experience needed"
    captains: list[str] = []           # "First name, class"
    mentor: str | None = None
    members: int | None = Field(default=None, ge=0)
    recruiting: Literal["open", "auditions", "full", "closed"] = "closed"
    ask: Annotated[str, StringConstraints(max_length=80)] = "Why do you want to join?"  # the question on the club's join form
    whatsapp: Annotated[str, StringConstraints(pattern=r"^(91[6-9]\d{9})?$")] = ""  # the club's own number; empty: the Gymkhana's
    trophies: list[Trophy] = []
    calendar: list[ClubDate] = []
    order: int = 100
    draft: bool = False                # written by us, waiting for the club to check
    sample: bool = False
    slug: str = ""
    body: str = ""

    @property
    def url(self) -> str:
        return f"/gymkhana/clubs/{self.slug}/"

    @property
    def grades(self) -> tuple[int, int]:
        """The classes who can join, read from `who` ("Classes VI to XII"). (1, 12) when it names none."""
        found = [ROMAN_N[r] for r in re.findall(r"\b(XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)\b", self.who or "")]
        if not found:
            return (1, 12)
        return (min(found), max(found)) if len(found) > 1 else (found[0], 12)


# ----------------------------------------------------------------------------- people

class Leader(Model):
    name: Short
    role: Short
    photo: str                         # a photo ID, jharokha frame
    message: str | None = None         # file in content/messages/, without .md
    excerpt: str | None = None
    note: str | None = None            # a line after the role, like an award
    message_html: str = ""

    @property
    def pronoun(self) -> str:
        return "her" if self.name.startswith(("Mrs", "Ms", "Smt")) else "his"


class CouncilMember(Model):
    name: Short
    post: Short
    klass: str = Field(alias="class")
    photo: str | None = None
    line: Annotated[str, StringConstraints(max_length=140)] | None = None  # "What I want to do this year"
    sample: bool = False


class People(Model):
    leaders: list[Leader]
    gymkhana_session: str
    gymkhana_council: list[CouncilMember] = []


# ----------------------------------------------------------------------------- albums

class AlbumPhoto(Model):
    src: str
    caption: str = ""


class Album(Model):
    title: Short
    date: dt.date
    summary: str = ""
    cover: str | None = None           # file name in the album folder; default: the first photo
    photo: str | None = None           # a photo ID from photos.yaml, shown as the cover until photos arrive
    captions: dict[str, str] = {}      # file name -> caption
    placeholders: int = 0              # empty slots to show until photos arrive
    tags: list[str] = []
    sample: bool = False
    slug: str = ""
    photos: list[AlbumPhoto] = []

    @property
    def url(self) -> str:
        return f"/life/albums/{self.slug}/"

    @property
    def cover_src(self) -> str | None:
        return next((p.src for p in self.photos if self.cover and p.src.endswith("/" + self.cover)),
                    self.photos[0].src if self.photos else None)


# ----------------------------------------------------------------------------- results and numbers

class Topper(Model):
    name: str | None = None            # leave out until the family agrees to the name being shown
    percent: float = Field(ge=0, le=100)
    stream: Literal["Science", "Commerce", "Humanities"] | None = None


class BoardResult(Model):
    toppers: list[Topper] = []
    students: int | None = Field(default=None, ge=0)
    above_90: int | None = Field(default=None, ge=0)
    pass_percent: float | None = Field(default=None, ge=0, le=100)


class YearResult(Model):
    year: int = Field(ge=2008, le=2100)
    X: BoardResult | None = None
    XII: BoardResult | None = None
    sample: bool = False


class Number(Model):
    value: Annotated[str, StringConstraints(min_length=1, max_length=12)]
    label: Annotated[str, StringConstraints(min_length=1, max_length=90)]
    style: Literal["plain", "fun"] = "plain"
    animal: Literal["squirrel", "peacock"] = "squirrel"
    sample: bool = False


class Feature(Model):
    value: str
    label: str
    sample: bool = False


class Numbers(Model):
    feature: list[Feature] = Field(max_length=2)
    tiles: list[Number]


class WallEntry(Model):
    name: Annotated[str, StringConstraints(pattern=r"^\S+$")] = Field(description="first name only")
    klass: str = Field(alias="class")
    story: Annotated[str, StringConstraints(min_length=10, max_length=180)]
    photo: str | None = None

    @field_validator("klass")
    @classmethod
    def _klass(cls, v):
        if not re.fullmatch(r"(Toddler|Nursery|KG|Prep|(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)( [A-H])?)", v):
            raise ValueError("write the class like VII B, X or Prep")
        return v


class WallWeek(Model):
    week: dt.date
    entries: list[WallEntry] = Field(min_length=1, max_length=8)
    sample: bool = False


# ----------------------------------------------------------------------------- pages with their own content files

class Milestone(Model):
    year: str
    text: str
    tbc: bool = False                  # shown dashed: still to be confirmed by the school


class Card(Model):
    title: Short
    text: str


class AboutPage(Model):
    lede: str
    story_lede: str
    milestones: list[Milestone]
    prayaas: str
    prayaas_cards: list[Card] = Field(max_length=4)


class Fact(Model):
    label: Short
    value: str


class RuleCard(Model):
    title: Short
    text: str
    colour: Literal["grey", "blue", "red", "plain"] = "plain"


class RuleSection(Model):
    id: Slug
    title: Short
    body: str = ""                     # Markdown
    callout: Card | None = None
    facts: list[Fact] = []
    cards: list[RuleCard] = []
    photo: str | None = None           # a photo ID
    body_html: str = ""


class RulesPage(Model):
    lede: str
    updated: dt.date
    sections: list[RuleSection] = Field(min_length=1)


class AdmissionStep(Model):
    title: Short
    text: str


class Document(Model):
    name: Short
    note: str | None = None


class Question(Model):
    q: Short = Field(alias="question")
    a: str = Field(alias="answer")


class Visits(Model):
    weekdays: list[Literal["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]]
    times: list[str] = Field(min_length=1)
    days_ahead: int = Field(default=5, ge=1, le=14)
    minutes: int = 30
    sample: bool = False


class AdmissionsPage(Model):
    lede: str
    classes_open: str
    steps: list[AdmissionStep] = Field(min_length=2, max_length=6)
    steps_sample: bool = False
    documents: list[Document]
    documents_sample: bool = False
    visits: Visits
    faq: list[Question] = []


class DisclosureDoc(Model):
    title: Short
    file: str | None = None            # an image in content/disclosure/, or empty until it arrives


class DisclosureSection(Model):
    id: Slug
    title: Short
    rows: list[Fact] = []
    documents: list[DisclosureDoc] = []


class DisclosurePage(Model):
    updated: dt.date
    sections: list[DisclosureSection]


class KzMoment(Model):
    title: Short
    text: str
    photo: str
    ring: Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")] = "#F0C76A"


class KzCelebration(Model):
    name: Short
    photo: str


class KzLetter(Model):
    char: Annotated[str, StringConstraints(min_length=1, max_length=2)]
    say: str                           # what the browser voice says until a teacher's recording arrives
    lang: Literal["hi-IN", "en-IN"]
    audio: str | None = None           # file in content/kids-zone/audio/
    colour: Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")]


class KzBranch(Model):
    name: Short
    line: str
    map: str | None = None


class KidsZonePage(Model):
    intro: str
    day: list[KzMoment] = Field(min_length=1, max_length=8)
    day_sample: bool = False
    celebrations: list[KzCelebration] = Field(max_length=8)
    letters: list[KzLetter] = Field(min_length=3, max_length=9)
    pack: list[str]
    pack_sample: bool = False
    branches: list[KzBranch] = Field(min_length=1)


class EventStep(Model):
    time: Short                        # "9:30"
    what: Short


class EventResult(Model):
    place: int = Field(ge=1, le=10)
    name: Short                        # the team or person
    note: str = ""                     # "Prahlad house", "Class IX"


class EventNumber(Model):
    n: str                             # "34", "1,200"
    label: Short                       # "teams", "saplings planted"


class ClubEvent(Model):
    """One Gymkhana event: a file in content/gymkhana/events/. Upcoming ones count down on the home page."""
    title: Short
    club: Slug | None = None           # the club running it; empty for the whole Gymkhana
    date: dt.date
    ends: dt.date | None = None        # last day, for events over several days
    time: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] | None = None  # "10:00", 24-hour
    where: str | None = None
    summary: Annotated[str, StringConstraints(max_length=160)] = ""
    photo: str | None = None
    end_time: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] | None = None
    signup: Literal["none", "team", "solo", "volunteer"] = "none"   # a sign-up form that writes a WhatsApp message
    team_size: int | None = Field(default=None, ge=2, le=20)
    houses: bool = False               # team sign-up asks for the house
    closes: dt.date | None = None      # last day to sign up; empty: the day before the event
    open_to: str | None = None         # "Classes VI to XII", "Everyone"
    how: list[str] = []                # how it works: rounds, rules, judging
    schedule: list[EventStep] = []     # on the day
    results: list[EventResult] = []    # after: the podium
    numbers: list[EventNumber] = []    # after: "34 teams"
    recap: str = ""                    # after: a short write-up (Markdown)
    photos: list[str] = []             # after: photo IDs
    month_only: bool = False           # old events where only the month is known
    draft: bool = False
    sample: bool = False
    slug: str = ""
    body: str = ""

    @property
    def last(self) -> dt.date:
        return self.ends or self.date

    @property
    def url(self) -> str:
        return f"/gymkhana/events/{self.slug}/"

    @property
    def signup_closes(self) -> dt.date:
        return self.closes or (self.date - dt.timedelta(days=1))

    def stage(self, day: dt.date) -> str:
        """before, today or after: the event page changes itself as the day comes and goes."""
        if self.month_only or day > self.last:
            return "after"
        return "today" if day >= self.date else "before"

    @property
    def session(self) -> str:
        """The school session it fell in, April to March: "2024-25"."""
        y = self.date.year if self.date.month >= 4 else self.date.year - 1
        return f"{y}-{str(y + 1)[2:]}"

    def utc(self, which: str = "start") -> dt.datetime:
        t = self.time or "09:00"
        if which == "end":
            if self.end_time:
                t = self.end_time
            else:
                h, m = map(int, t.split(":"))
                t = f"{min(h + 2, 23):02d}:{m:02d}"
        d = self.date if which == "start" else self.last
        h, m = map(int, t.split(":"))
        return dt.datetime(d.year, d.month, d.day, h, m) - dt.timedelta(hours=5, minutes=30)

    @property
    def recap_html(self) -> str:
        return markdown(self.recap) if self.recap else ""

    @property
    def starts_at(self) -> str:
        """ISO time in India, for the countdown."""
        return f"{self.date.isoformat()}T{self.time or '09:00'}:00+05:30"

    def countdown(self, day: dt.date) -> tuple[int, int, int]:
        """Days, hours and minutes from the start of `day` (India) to the start. The page's script keeps it live."""
        h, m = map(int, (self.time or "09:00").split(":"))
        mins = max(0, (self.date - day).days * 1440 + h * 60 + m)
        return mins // 1440, mins % 1440 // 60, mins % 60

    @property
    def when_label(self) -> str:
        if self.month_only:
            return self.date.strftime("%B %Y")
        d = self.date.strftime("%a %-d %B")
        if self.ends and self.ends != self.date:
            d += " to " + self.ends.strftime("%a %-d %B")
        return d


class QuizAnswer(Model):
    a: Annotated[str, StringConstraints(max_length=60)]
    clubs: dict[Slug, int]             # each club this answer nudges up, and by how much (1 to 3)


class QuizQuestion(Model):
    q: Annotated[str, StringConstraints(max_length=80)]
    answers: list[QuizAnswer] = Field(min_length=2, max_length=6)


class FaqItem(Model):
    q: Short
    a: str


class JoinPage(Model):
    """content/gymkhana/join.yaml: the club quiz and the questions under the application."""
    questions: list[QuizQuestion] = Field(min_length=3, max_length=8)
    faq: list[FaqItem] = []
    draft: bool = False


class ProjectLink(Model):
    label: Short                       # "Code", "Video", "The competition"
    url: Annotated[str, StringConstraints(pattern=r"^https://")]


class Project(Model):
    """Something students made: a file in content/gymkhana/projects/."""
    title: Short
    club: Slug
    kind: Literal["built", "performed", "made", "changed"]   # tech, stage, art/film/writing, drives and campaigns
    makers: list[str] = []             # "Aarav, X A": first names and class only
    when: Short                        # "Term 2, 2025"
    year: int = Field(ge=2000, le=2100)
    summary: Annotated[str, StringConstraints(max_length=160)] = ""
    photo: str | None = None
    photos: list[str] = []
    links: list[ProjectLink] = []
    featured: bool = False
    draft: bool = False
    sample: bool = False
    slug: str = ""
    body: str = ""

    @property
    def url(self) -> str:
        return f"/gymkhana/projects/{self.slug}/"


class ElectionStage(Model):
    name: Short                        # "Nominations"
    start: dt.date
    end: dt.date | None = None         # empty: one day

    @property
    def last(self) -> dt.date:
        return self.end or self.start

    @property
    def label(self) -> str:
        if not self.end or self.end == self.start:
            return self.start.strftime("%-d %b")
        return f"{self.start:%-d %b} to {self.end:%-d %b}"


class ElectionPost(Model):
    post: Short
    who: str                           # who can stand: "Class XII"


class Candidate(Model):
    name: Short
    klass: str = Field(alias="class")
    post: Short
    photo: str | None = None
    manifesto: str = ""                # Markdown, written by the candidate

    @property
    def manifesto_html(self) -> str:
        return markdown(self.manifesto) if self.manifesto else ""


class Elected(Model):
    post: Short
    name: Short


class Election(Model):
    session: str                       # the council being elected: "2027-28"
    stages: list[ElectionStage] = Field(min_length=1)
    posts: list[ElectionPost] = []
    candidates: list[Candidate] = []
    results: list[Elected] = []
    sample: bool = False

    def on(self, day: dt.date) -> bool:
        """Election mode: from the first stage until three weeks after the last."""
        return self.stages[0].start <= day <= self.stages[-1].last + dt.timedelta(days=21)

    def stage_now(self, day: dt.date) -> int:
        """Index of the stage happening now, or the next one; len(stages) once all are over."""
        for i, st in enumerate(self.stages):
            if day <= st.last:
                return i
        return len(self.stages)


class PastCouncil(Model):
    session: str
    members: list[Elected] = []
    note: str = ""


class CouncilPage(Model):
    """content/gymkhana/council.yaml: mentors, elections and past councils."""
    overall_mentor: str | None = None
    election: Election | None = None
    past: list[PastCouncil] = []
    draft: bool = False


class RuleSection(Model):
    title: Short
    body: str

    @property
    def html(self) -> str:
        return markdown(self.body)


class GymAbout(Model):
    """content/gymkhana/about.yaml."""
    intro: str
    leaders_do: list[str] = []
    mentors_do: list[str] = []
    values: list[str] = []
    values_note: str = ""
    rulebook: list[RuleSection] = []
    draft: bool = False


class Credit(Model):
    role: Short                        # "Built by"
    names: str = ""                    # empty: "To come"
    team: str = ""                     # "LoopStack web team"
    url: Annotated[str, StringConstraints(pattern=r"^https://")] | None = None


class Change(Model):
    date: dt.date
    title: Short
    note: str = ""


class MadeBy(Model):
    """content/gymkhana/made-by.yaml: credits, what changed, house rules."""
    credits: list[Credit] = []
    changes: list[Change] = []
    rules: list[str] = []


class LiveCounter(Model):
    club: Slug
    n: Annotated[str, StringConstraints(pattern=r"^[0-9][0-9,.]*\+?$")]   # "340", "1,200"
    label: Short                       # "saplings planted"
    note: str = ""                     # "this session"
    sample: bool = False


class LiveMotion(Model):
    club: Slug = "voicefloor"
    text: Annotated[str, StringConstraints(max_length=140)]   # "This house believes…"
    month: Short                       # "November 2026"
    votes_for: int = Field(default=0, ge=0, alias="for")
    votes_against: int = Field(default=0, ge=0, alias="against")
    sample: bool = False

    @property
    def pct_for(self) -> int:
        total = self.votes_for + self.votes_against
        return round(100 * self.votes_for / total) if total else 50


class LivePhoto(Model):
    club: Slug = "imagilens"
    photo: str
    by: Short                          # "Riya, IX B"
    caption: str = ""
    sample: bool = False


class LiveWriting(Model):
    club: Slug = "lorebound"
    title: Short
    excerpt: Annotated[str, StringConstraints(max_length=240)]
    by: Short
    link: str | None = None            # the whole piece, if it's somewhere
    sample: bool = False


class LivePage(Model):
    """content/gymkhana/live.yaml: the "Live from the clubs" corners, each kept by its club."""
    sky_club: Slug | None = "cosmos"   # the club whose page and corner show the sky over Jaipur
    counters: list[LiveCounter] = []
    motion: LiveMotion | None = None
    photo: LivePhoto | None = None
    writing: LiveWriting | None = None

    def for_club(self, slug: str) -> list:
        items = [c for c in self.counters if c.club == slug]
        items += [x for x in (self.motion, self.photo, self.writing) if x and x.club == slug]
        return items


class Polaroid(Model):
    photo: str
    caption: Annotated[str, StringConstraints(max_length=28)] = ""


class Recruitment(Model):
    opens: dt.date
    closes: dt.date
    session: str
    note: str = ""

    def open_on(self, day: dt.date) -> bool:
        return self.opens <= day <= self.closes


class GymkhanaPage(Model):
    intro: str
    email: str
    recruitment: Recruitment | None = None
    ideas_whatsapp: Annotated[str, StringConstraints(pattern=r"^(91[6-9]\d{9})?$")] = ""  # idea drop; empty: whatsapp below
    whatsapp: Annotated[str, StringConstraints(pattern=r"^(91[6-9]\d{9})?$")] = ""
    instagram: str | None = None
    mosaic: list[Polaroid] = Field(min_length=1, max_length=4)  # the polaroids pinned beside the home headline
    max_clubs: int = Field(default=2, ge=1, le=4)


class TourStop(Model):
    title: Short
    text: str
    photo: str


class LifePage(Model):
    intro: str
    tour: list[TourStop] = Field(min_length=1)
    tour_sample: bool = False


class Stage(Model):
    id: Slug
    title: Short
    classes: Short
    text: str
    points: list[str] = []
    photo: str | None = None
    link: str | None = None
    link_label: str | None = None


class LearningPage(Model):
    intro: str
    stages: list[Stage] = Field(min_length=1)
    sample: bool = False


class StaffMember(Model):
    name: Short
    role: Short
    subject: str | None = None


class StaffGroup(Model):
    title: Short
    people: list[StaffMember] = []


class StaffPage(Model):
    intro: str
    groups: list[StaffGroup] = []


class Opening(Model):
    title: Short
    kind: Literal["Full time", "Part time", "Contract"] = "Full time"
    details: str = ""
    sample: bool = False


class CareersPage(Model):
    intro: str
    email: str
    how: list[str]
    openings: list[Opening] = []


class ParentsPage(Model):
    intro: str
    faq: list[Question] = []


# ----------------------------------------------------------------------------- loading

@dataclass
class Content:
    notices: list[Notice] = field(default_factory=list)
    events: list[Event] = field(default_factory=list)
    councils: list[Council] = field(default_factory=list)
    clubs: list[Club] = field(default_factory=list)
    gym_events: list[ClubEvent] = field(default_factory=list)
    join: JoinPage | None = None
    projects: list[Project] = field(default_factory=list)
    council_page: CouncilPage | None = None
    gym_about: GymAbout | None = None
    made_by: MadeBy | None = None
    live: LivePage | None = None
    people: People | None = None
    albums: list[Album] = field(default_factory=list)
    results: list[YearResult] = field(default_factory=list)
    numbers: Numbers | None = None
    wall: list[WallWeek] = field(default_factory=list)
    about: AboutPage | None = None
    rules: RulesPage | None = None
    admissions: AdmissionsPage | None = None
    disclosure: DisclosurePage | None = None
    kidszone: KidsZonePage | None = None
    gymkhana: GymkhanaPage | None = None
    life: LifePage | None = None
    learning: LearningPage | None = None
    staff: StaffPage | None = None
    careers: CareersPage | None = None
    parents: ParentsPage | None = None
    hidden_samples: int = 0
    drafts: list[str] = field(default_factory=list)

    # ---- views the templates use
    def notice(self, slug: str) -> Notice:
        return next(n for n in self.notices if n.slug == slug)

    def pinned(self, day: dt.date) -> list[Notice]:
        return [n for n in self.notices if n.pinned_on(day)]

    def latest(self, day: dt.date, count: int = 5, skip_pinned: bool = True) -> list[Notice]:
        return [n for n in self.notices if n.date <= day and not (skip_pinned and n.pinned_on(day))][:count]

    def related(self, n: Notice, count: int = 2) -> list[Notice]:
        """Other notices for the same classes, nearest in date first."""
        pool = [m for m in self.notices if m.slug != n.slug and set(m.groups) & set(n.groups)]
        return sorted(pool, key=lambda m: abs((m.date - n.date).days))[:count]

    def key_dates(self, n: Notice) -> list[dict]:
        """The notice's own key dates, plus calendar events that point to it, by date."""
        rows = [{"date": k.date, "label": k.label} for k in n.key_dates]
        rows += [{"date": e.date, "label": e.title} for e in self.events if e.notice == n.slug
                 and not any(r["date"] == e.date for r in rows)]
        return sorted(rows, key=lambda r: r["date"])

    def notices_by_month(self, day: dt.date):
        """[(month label, [notices])], newest first; future-dated notices wait for their date."""
        months: dict[str, list[Notice]] = {}
        for n in self.notices:
            if n.date <= day:
                months.setdefault(n.date.strftime("%B %Y"), []).append(n)
        return list(months.items())

    def events_in(self, year: int, month: int) -> list[Event]:
        first = dt.date(year, month, 1)
        nxt = dt.date(year + month // 12, month % 12 + 1, 1)
        return [e for e in self.events if e.date < nxt and e.last >= first]

    def month_marks(self, year: int, month: int, day: dt.date | None = None) -> dict[int, str]:
        """{day of month: kind} for the month_calendar macro."""
        marks: dict[int, str] = {}
        rank = {"break": 1, "holiday": 1, "ptm": 2, "exam": 2, "event": 3}
        for e in self.events_in(year, month):
            for d in e.days():
                if d.month == month and rank[e.kind] >= rank.get(marks.get(d.day, ""), 0):
                    marks[d.day] = {"event": "event", "ptm": "ptm", "exam": "soft"}.get(e.kind, "break")
        if day and day.year == year and day.month == month:
            marks[day.day] = "today"
        return marks

    def upcoming(self, day: dt.date, count: int = 5, kinds=("event", "ptm", "exam", "break", "holiday")) -> list[Event]:
        return [e for e in self.events if e.last >= day and e.kind in kinds][:count]

    def closed_on(self, day: dt.date) -> Event | None:
        return next((e for e in self.events if e.closes_school and e.date <= day <= e.last), None)

    def today(self, day: dt.date, hours: str | None) -> dict:
        closure = self.closed_on(day)
        open_ = day.weekday() != 6 and closure is None
        latest = (self.pinned(day) + self.latest(day, 1))[:1]
        nxt = [e for e in self.events if e.date > day and e.kind in ("event", "ptm", "exam", "break")][:1]
        return {
            "date": day, "open": open_, "hours": hours,
            "status": ("School is open" + (f" · {hours}" if hours else "")) if open_
            else (f"Closed today · {closure.title}" if closure else "Closed today · Sunday"),
            "notice": {"title": latest[0].title, "href": latest[0].url} if latest else None,
            "next": {"label": nxt[0].title, "date": nxt[0].date} if nxt else None,
        }

    def visit_days(self, day: dt.date) -> list[dt.date]:
        """The next open days for campus visits, from tomorrow, skipping holidays and breaks."""
        v = self.admissions.visits if self.admissions else None
        if not v:
            return []
        out, d = [], day
        while len(out) < v.days_ahead and (d - day).days < 60:
            d += dt.timedelta(days=1)
            if d.strftime("%a") in v.weekdays and not self.closed_on(d):
                out.append(d)
        return out

    def club(self, slug: str) -> Club:
        return next(k for k in self.clubs if k.slug == slug)

    def council_of(self, club: Club) -> Council:
        return next(c for c in self.councils if c.slug == club.council)

    def recruiting_now(self, day: dt.date) -> bool:
        g = self.gymkhana
        return bool(g and g.recruitment and g.recruitment.open_on(day))

    def open_clubs(self) -> list[Club]:
        return [k for k in self.clubs if k.recruiting in ("open", "auditions")]

    def gym_upcoming(self, day: dt.date) -> list[ClubEvent]:
        return [e for e in self.gym_events if e.last >= day and not e.month_only]

    def gym_past(self, day: dt.date) -> list[ClubEvent]:
        return [e for e in reversed(self.gym_events) if e.last < day or e.month_only]

    def club_or_none(self, slug: str | None) -> Club | None:
        return next((k for k in self.clubs if k.slug == slug), None)

    def council_clubs(self) -> list[tuple[Council, list[Club]]]:
        return [(c, [k for k in self.clubs if k.council == c.slug]) for c in self.councils]

    @property
    def latest_results(self) -> YearResult | None:
        return self.results[0] if self.results else None


class ContentError(Exception):
    def __init__(self, problems: dict[str, list[str]]):
        self.problems = problems
        lines = [f"{len(sum(problems.values(), []))} problem(s) in the content. Nothing was built.", ""]
        for where, msgs in problems.items():
            lines.append(where)
            lines += [f"  • {m}" for m in msgs]
            lines.append("")
        super().__init__("\n".join(lines).rstrip())


def _explain(err: ValidationError, prefix: str = "") -> list[str]:
    out = []
    for e in err.errors():
        loc = ".".join(str(p + 1) if isinstance(p, int) else str(p) for p in e["loc"] if p != "__root__")
        msg = e["msg"].removeprefix("Value error, ")
        if e["type"] == "extra_forbidden":
            msg = "this field isn't known: check the spelling, or remove it"
        elif e["type"] == "missing":
            msg = "this field is required"
        elif e["type"] == "literal_error":
            msg = msg.replace("Input should be", "must be")
        elif e["type"].startswith("date"):
            msg = "write the date as YYYY-MM-DD, like 2026-12-18"
        label = f"{prefix}{loc}" if (prefix or loc) else "file"
        got = e.get("input")
        tail = f" (got {got!r})" if e["type"] in ("literal_error", "string_pattern_mismatch") and not isinstance(got, dict) else ""
        out.append(f"{label}: {msg}{tail}")
    return out


FRONT = re.compile(r"\A---\s*\n(.*?)\n---\s*\n?(.*)\Z", re.S)


class Loader:
    def __init__(self, root: Path, production: bool):
        self.root = root
        self.production = production
        self.problems: dict[str, list[str]] = {}
        self.hidden = 0

    def problem(self, path: Path | str, msg: str) -> None:
        key = str(Path(path).relative_to(self.root.parent)) if isinstance(path, Path) else path
        self.problems.setdefault(key, []).append(msg)

    def keep(self, item) -> bool:
        if self.production and getattr(item, "sample", False):
            self.hidden += 1
            return False
        return True

    def yaml_file(self, name: str, default=None):
        f = self.root / name
        if not f.exists():
            return default
        try:
            return yaml.safe_load(f.read_text(encoding="utf-8"))
        except yaml.YAMLError as e:
            mark = getattr(e, "problem_mark", None)
            self.problem(f, f"the file can't be read as YAML{f' near line {mark.line + 1}' if mark else ''}: "
                            f"check indentation and that text with a colon is in quotes")
            return default

    def build(self, model, data, where: Path, prefix: str = ""):
        try:
            return model.model_validate(data)
        except ValidationError as e:
            for m in _explain(e, prefix):
                self.problem(where, m)
            return None

    def markdown_files(self, folder: str):
        """(path, front matter, body) for every .md in a folder."""
        for f in sorted((self.root / folder).glob("*.md")):
            text = f.read_text(encoding="utf-8").replace("\r\n", "\n")
            m = FRONT.match(text)
            if not m:
                self.problem(f, "the details at the top must sit between two lines of three dashes (---)")
                continue
            try:
                meta = yaml.safe_load(m.group(1)) or {}
            except yaml.YAMLError:
                self.problem(f, "the details at the top can't be read: check indentation and quotes")
                continue
            if not isinstance(meta, dict):
                self.problem(f, "the details at the top must be lines of `name: value`")
                continue
            yield f, meta, m.group(2).strip()

    # ---- each collection

    def notices(self) -> list[Notice]:
        out = []
        for f, meta, body in self.markdown_files("notices"):
            m = re.fullmatch(r"(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)", f.stem)
            if not m:
                self.problem(f, "name the file YYYY-MM-DD-short-name.md, lower case, hyphens, like "
                                "2026-11-28-winter-break.md")
                continue
            n = self.build(Notice, meta, f)
            if n is None:
                continue
            if str(n.date) != m.group(1):
                self.problem(f, f"the date in the file name ({m.group(1)}) and the date field ({n.date}) differ")
                continue
            if not body:
                self.problem(f, "the notice has no text below the details")
                continue
            n.slug, n.body = f.stem, markdown(body)
            n.text = re.sub(r"[#*_|`>\[\]()-]+", " ", body)[:600]
            if self.keep(n):
                out.append(n)
        return sorted(out, key=lambda n: (n.date, n.slug), reverse=True)

    def events(self, notice_slugs: set[str]) -> list[Event]:
        f = self.root / "events.yaml"
        data = self.yaml_file("events.yaml", {"events": []}) or {}
        out = []
        for i, item in enumerate(data.get("events") or []):
            e = self.build(Event, item, f, prefix=f"event {i + 1} ({(item or {}).get('title', 'untitled')}): ")
            if e is None:
                continue
            if e.notice and e.notice not in notice_slugs:
                self.problem(f, f"event {i + 1} ({e.title}): notice {e.notice!r} doesn't match any file in "
                                f"notices/ (use the file name without .md)")
                continue
            if self.keep(e):
                out.append(e)
        return sorted(out, key=lambda e: (e.date, e.title))

    def councils(self) -> list[Council]:
        f = self.root / "councils.yaml"
        data = self.yaml_file("councils.yaml", {"councils": []}) or {}
        return [c for i, item in enumerate(data.get("councils") or [])
                if (c := self.build(Council, item, f, prefix=f"council {i + 1}: "))]

    def clubs(self, councils: set[str]) -> list[Club]:
        out = []
        for f, meta, body in self.markdown_files("clubs"):
            c = self.build(Club, meta, f)
            if c is None:
                continue
            if c.council not in councils:
                self.problem(f, f"council must be one of {', '.join(sorted(councils))} (got {c.council!r})")
                continue
            c.slug, c.body = f.stem, markdown(body)
            if self.keep(c):
                out.append(c)
        return sorted(out, key=lambda c: (c.order, c.name))

    def gym_events(self, clubs: set[str]) -> list[ClubEvent]:
        out = []
        for f, meta, body in self.markdown_files("gymkhana/events"):
            e = self.build(ClubEvent, meta, f)
            if e is None:
                continue
            if e.club and e.club not in clubs:
                self.problem(f, f"club {e.club!r} isn't a file in clubs/ (use the file name without .md, or leave it out for the whole Gymkhana)")
                continue
            if e.ends and e.ends < e.date:
                self.problem(f, "ends is before date")
                continue
            e.slug, e.body = f.stem, markdown(body) if body else ""
            if self.keep(e):
                out.append(e)
        return sorted(out, key=lambda e: (e.date, e.time or "", e.title))

    def projects(self, clubs: set[str]) -> list[Project]:
        out = []
        for f, meta, body in self.markdown_files("gymkhana/projects"):
            pr = self.build(Project, meta, f)
            if pr is None:
                continue
            if pr.club not in clubs:
                self.problem(f, f"club {pr.club!r} isn't a file in clubs/")
                continue
            pr.slug, pr.body = f.stem, markdown(body) if body else ""
            if self.keep(pr):
                out.append(pr)
        return sorted(out, key=lambda pr: (not pr.featured, -pr.year, pr.title))

    def people(self) -> People | None:
        f = self.root / "people.yaml"
        p = self.build(People, self.yaml_file("people.yaml", {}), f)
        if p is None:
            return None
        for leader in p.leaders:
            if leader.message:
                mf = self.root / "messages" / f"{leader.message}.md"
                if mf.exists():
                    leader.message_html = markdown(mf.read_text(encoding="utf-8"))
                else:
                    self.problem(f, f"{leader.name}: message file messages/{leader.message}.md doesn't exist")
        if self.production:
            before = len(p.gymkhana_council)
            p.gymkhana_council = [m for m in p.gymkhana_council if not m.sample]
            self.hidden += before - len(p.gymkhana_council)
        return p

    def albums(self, out_dir: Path) -> list[Album]:
        out = []
        for folder in sorted(d for d in (self.root / "albums").glob("*") if d.is_dir()):
            f = folder / "album.yaml"
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", folder.name):
                self.problem(folder, "name album folders in lower case with hyphens, like sports-day-2026")
                continue
            if not f.exists():
                self.problem(folder, "the folder needs an album.yaml with at least a title and a date")
                continue
            a = self.build(Album, self.yaml_file(str(f.relative_to(self.root)), {}), f)
            if a is None:
                continue
            a.slug = folder.name
            files = sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_EXT)
            for name in a.captions:
                if not (folder / name).exists():
                    self.problem(f, f"captions: there's no photo called {name!r} in the folder")
            if a.cover and not (folder / a.cover).exists():
                self.problem(f, f"cover: there's no photo called {a.cover!r} in the folder")
            if not self.keep(a):
                continue
            for p in files:
                dest = out_dir / "albums" / a.slug / p.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(p.read_bytes())
                a.photos.append(AlbumPhoto(src=f"/albums/{a.slug}/{p.name}", caption=a.captions.get(p.name, "")))
            out.append(a)
        return sorted(out, key=lambda a: a.date, reverse=True)

    def results(self) -> list[YearResult]:
        f = self.root / "results.yaml"
        data = self.yaml_file("results.yaml", {"years": []}) or {}
        out = [r for i, item in enumerate(data.get("years") or [])
               if (r := self.build(YearResult, item, f, prefix=f"year {(item or {}).get('year', i + 1)}: "))
               and self.keep(r)]
        return sorted(out, key=lambda r: r.year, reverse=True)

    def numbers(self) -> Numbers | None:
        n = self.build(Numbers, self.yaml_file("numbers.yaml", {"feature": [], "tiles": []}), self.root / "numbers.yaml")
        if n and self.production:
            before = len(n.feature) + len(n.tiles)
            n.feature = [x for x in n.feature if not x.sample]
            n.tiles = [x for x in n.tiles if not x.sample]
            self.hidden += before - len(n.feature) - len(n.tiles)
        return n

    def page(self, name: str, model):
        """content/pages/<name>.yaml, checked against its model."""
        f = self.root / "pages" / f"{name}.yaml"
        if not f.exists():
            self.problem(f, "this page's content file is missing")
            return None
        before = len(self.problems.get(str(f.relative_to(self.root.parent)), []))
        data = self.yaml_file(f"pages/{name}.yaml", None)
        if data is None:
            if len(self.problems.get(str(f.relative_to(self.root.parent)), [])) == before:
                self.problem(f, "the file is empty")
            return None
        return self.build(model, data, f)

    def wall(self) -> list[WallWeek]:
        f = self.root / "wall.yaml"
        data = self.yaml_file("wall.yaml", {"weeks": []}) or {}
        out = [w for i, item in enumerate(data.get("weeks") or [])
               if (w := self.build(WallWeek, item, f, prefix=f"week {(item or {}).get('week', i + 1)}: "))
               and self.keep(w)]
        return sorted(out, key=lambda w: w.week, reverse=True)


def load_content(root: Path, out_dir: Path, production: bool, photo_ids: set[str]) -> Content:
    """Load and check everything; raise ContentError listing every problem at once."""
    ld = Loader(root, production)
    c = Content()
    c.notices = ld.notices()
    c.events = ld.events({n.slug for n in c.notices} | {p.stem for p in (root / "notices").glob("*.md")})
    c.councils = ld.councils()
    c.clubs = ld.clubs({x.slug for x in c.councils})
    c.gym_events = ld.gym_events({k.slug for k in c.clubs})
    c.projects = ld.projects({k.slug for k in c.clubs})
    for name, attr, model in (("council", "council_page", CouncilPage), ("about", "gym_about", GymAbout), ("made-by", "made_by", MadeBy)):
        f = root / "gymkhana" / f"{name}.yaml"
        if f.exists():
            setattr(c, attr, ld.build(model, ld.yaml_file(f"gymkhana/{name}.yaml", {}) or {}, f))
    lf = root / "gymkhana" / "live.yaml"
    if lf.exists():
        c.live = ld.build(LivePage, ld.yaml_file("gymkhana/live.yaml", {}) or {}, lf)
        if c.live:
            slugs = {k.slug for k in c.clubs}
            for x in [*c.live.counters, c.live.motion, c.live.photo, c.live.writing]:
                if x and x.club not in slugs:
                    ld.problem(lf, f"club {x.club!r} isn't a file in clubs/")
            if c.live.sky_club and c.live.sky_club not in slugs:
                ld.problem(lf, f"sky_club {c.live.sky_club!r} isn't a file in clubs/")
            if production:
                before = len(c.live.counters) + sum(1 for x in (c.live.motion, c.live.photo, c.live.writing) if x)
                c.live.counters = [x for x in c.live.counters if not x.sample]
                for attr in ("motion", "photo", "writing"):
                    if getattr(c.live, attr) and getattr(c.live, attr).sample:
                        setattr(c.live, attr, None)
                ld.hidden += before - len(c.live.counters) - sum(1 for x in (c.live.motion, c.live.photo, c.live.writing) if x)
    if c.council_page and c.council_page.election and production and c.council_page.election.sample:
        c.council_page.election = None
        ld.hidden += 1
    jf = root / "gymkhana" / "join.yaml"
    if jf.exists():
        c.join = ld.build(JoinPage, ld.yaml_file("gymkhana/join.yaml", {}) or {}, jf)
        if c.join:
            slugs = {k.slug for k in c.clubs}
            for i, qn in enumerate(c.join.questions, 1):
                for ans in qn.answers:
                    for slug, w in ans.clubs.items():
                        if slug not in slugs:
                            ld.problem(jf, f"question {i}, \"{ans.a}\": {slug!r} isn't a club file in clubs/")
                        elif not 1 <= w <= 3:
                            ld.problem(jf, f"question {i}, \"{ans.a}\": give {slug} 1, 2 or 3 points (got {w})")
    c.people = ld.people()
    c.albums = ld.albums(out_dir)
    c.results = ld.results()
    c.numbers = ld.numbers()
    c.wall = ld.wall()
    c.about = ld.page("about", AboutPage)
    c.rules = ld.page("rules", RulesPage)
    c.admissions = ld.page("admissions", AdmissionsPage)
    c.disclosure = ld.page("disclosure", DisclosurePage)
    c.kidszone = ld.page("kids-zone", KidsZonePage)
    c.gymkhana = ld.page("gymkhana", GymkhanaPage)
    c.life = ld.page("life", LifePage)
    c.learning = ld.page("learning", LearningPage)
    c.staff = ld.page("staff", StaffPage)
    c.careers = ld.page("careers", CareersPage)
    c.parents = ld.page("parents", ParentsPage)
    if c.careers and production:
        before = len(c.careers.openings)
        c.careers.openings = [o for o in c.careers.openings if not o.sample]
        ld.hidden += before - len(c.careers.openings)
    if c.kidszone:
        for l in c.kidszone.letters:
            if l.audio and not (root / "kids-zone" / "audio" / l.audio).exists():
                ld.problem("content/pages/kids-zone.yaml", f"letter {l.char}: there's no file kids-zone/audio/{l.audio}")
    if c.rules:
        for sec in c.rules.sections:
            sec.body_html = markdown(sec.body)
    if c.disclosure:
        for sec in c.disclosure.sections:
            for d in sec.documents:
                if d.file and not (root / "disclosure" / d.file).exists():
                    ld.problem("content/pages/disclosure.yaml", f"{d.title}: there's no file disclosure/{d.file}")

    # photo IDs used by content must exist in photos.yaml
    refs = [("people.yaml", l.name, l.photo) for l in (c.people.leaders if c.people else [])]
    refs += [(f"clubs/{k.slug}.md", k.name, k.photo) for k in c.clubs]
    refs += [("wall.yaml", e.name, e.photo) for w in c.wall for e in w.entries]
    refs += [(f"albums/{a.slug}/album.yaml", a.title, a.photo) for a in c.albums]
    refs += [("pages/rules.yaml", sec.title, sec.photo) for sec in (c.rules.sections if c.rules else [])]
    if c.kidszone:
        refs += [("pages/kids-zone.yaml", m.title, m.photo) for m in c.kidszone.day]
        refs += [("pages/kids-zone.yaml", m.name, m.photo) for m in c.kidszone.celebrations]
    if c.life:
        refs += [("pages/life.yaml", t.title, t.photo) for t in c.life.tour]
    if c.learning:
        refs += [("pages/learning.yaml", st.title, st.photo) for st in c.learning.stages]
    if c.gymkhana:
        refs += [("pages/gymkhana.yaml", "mosaic", m.photo) for m in c.gymkhana.mosaic]
    refs += [(f"gymkhana/events/{e.slug}.md", e.title, pid) for e in c.gym_events for pid in [e.photo, *e.photos]]
    refs += [(f"gymkhana/projects/{pr.slug}.md", pr.title, pid) for pr in c.projects for pid in [pr.photo, *pr.photos]]
    if c.council_page and c.council_page.election:
        refs += [("gymkhana/council.yaml", cd.name, cd.photo) for cd in c.council_page.election.candidates]
    if c.live and c.live.photo:
        refs += [("gymkhana/live.yaml", "photo of the week", c.live.photo.photo)]
    for where, who, pid in refs:
        if pid and pid not in photo_ids:
            ld.problem(where, f"{who}: photo {pid!r} isn't in photos.yaml")

    if ld.problems:
        raise ContentError(ld.problems)
    c.hidden_samples = ld.hidden
    c.drafts = [f"clubs/{k.slug}.md" for k in c.clubs if k.draft] + [f"gymkhana/events/{e.slug}.md" for e in c.gym_events if e.draft] + (["gymkhana/join.yaml"] if c.join and c.join.draft else []) + [f"gymkhana/projects/{pr.slug}.md" for pr in c.projects if pr.draft] + [f"gymkhana/{n}.yaml" for n, x in (("council", c.council_page), ("about", c.gym_about)) if x and x.draft]
    return c
