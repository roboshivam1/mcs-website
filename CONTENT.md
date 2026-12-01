# Editing the site's content

Everything the site says lives in `content/`. Change a file, push, and the site rebuilds in about a minute.
From step 10 the office does this through a web editor (Decap CMS) that writes these same files, so nobody
needs Git; until then this is the map.

Before pushing, run `python build.py check`. It reads every file and lists anything wrong, in plain words,
file by file. If anything is wrong, nothing is built, so a typo never breaks the live site.

## The rule for samples

Anything with `sample: true` shows on preview builds (mcsjaipur.pages.dev) and is left out of the live site.
Replace a sample with the real thing and delete the `sample: true` line.

## What goes where

| To change | Edit | Notes |
|---|---|---|
| A notice or circular | `notices/YYYY-MM-DD-short-name.md` | Copy `notices/_TEMPLATE.md.txt`. The date in the file name must match `date:` |
| Holidays, exams, PTMs, events | `events.yaml` | `kind`: event, holiday, break, ptm, exam. Holidays and breaks mark the school closed in the Today strip |
| School timings | `school.yaml` → `timings` | Shown as "School is open · 8:00 am to 2:00 pm" |
| A Gymkhana club | `clubs/<club>.md` | `council` is one of the slugs in `councils.yaml` |
| The Gymkhana council | `people.yaml` → `gymkhana_council` | First names and class only |
| Leadership and messages | `people.yaml`, `messages/<name>.md` | |
| A photo album | `albums/<event-year>/` | `album.yaml` plus the photos in the same folder |
| Board results | `results.yaml` | Leave out a topper's name until the family agrees |
| Home's number tiles | `numbers.yaml` | |
| Wall of Prayaas | `wall.yaml` | Newest week first, first names and class only |
| A fixed photo on a page | `photos/<ID>.jpg` | IDs are in `photos.yaml` and the inputs list |
| About: story, milestones, the Prayaas idea | `pages/about.yaml` | Milestones with `tbc: true` show dashed |
| Rules and policies | `pages/rules.yaml` | One section per topic; the contents list builds itself |
| Admissions: steps, documents, visit slots, FAQ | `pages/admissions.yaml` | Class cut-offs are in `school.yaml` → `admissions` |
| Mandatory disclosure | `pages/disclosure.yaml`, scans in `disclosure/` | Scans as images, not PDFs |
| Kids Zone | `pages/kids-zone.yaml`, recordings in `kids-zone/audio/` | Letters play the recording if there is one, else the phone's voice |
| Gymkhana: intro, photos, events, its WhatsApp number | `pages/gymkhana.yaml` | The Gymkhana team's file, with `clubs/` and the council in `people.yaml` |
| Life at MCS: intro and campus tour | `pages/life.yaml` | Albums and the Wall have their own files |
| Learning, one block per stage | `pages/learning.yaml` | |
| Parents' corner questions | `pages/parents.yaml` | The rest of the page gathers itself |
| Staff list | `pages/staff.yaml` | Only people who agreed to be listed |
| Teaching openings | `pages/careers.yaml` | With none, the page says so |

## Who a notice is for

`classes:` takes `[all]`, or any mix of `kids-zone`, `primary` (I–V), `middle` (VI–VIII), `secondary` (IX–X), `senior` (XI–XII)
and single classes (`X`, `XII`, or `10`). The site writes it out ("Classes X, XII") and files the notice
under the right chips on the notice board.

## Pinning

`pinned_until: 2026-12-24` keeps a notice at the top of the notice board and in Home's Today strip until
that date. Pin one or two at a time.

## Seeing another day

`SITE_TODAY=2026-12-25 python build.py serve` builds the site as it will look on that day: which notices
are new, whether school is open, what's coming up. The live site rebuilds itself every night at 00:05.

## The Gymkhana (for the Gymkhana team)

| To change | Edit | Notes |
|---|---|---|
| A club's page | `clubs/<club>.md` | Details on top (meets, who can join, captains, mentor, recruiting, trophies, calendar), the club's own words below |
| Which style a club's page uses | `room:` in its file | One of blueprint, terminal, night-sky, ledger, dance-floor, vinyl, curtains, paint, film, book, kraft-leaves, lighthouse, podium, plain |
| Recruiting or not | `recruiting:` in its file | open, auditions, full or closed |
| The councils | `councils.yaml` | Name, colour, one line, secretary, mentor |
| Recruitment season | `pages/gymkhana.yaml` → `recruitment` | The banner shows between `opens` and `closes` |
| The council's handwriting | `gymkhana/hand/<key>.png` | Replaces the stand-in handwriting wherever that key is used |
| An event | `gymkhana/events/<date>-<name>.md` | Copy `_TEMPLATE.md.txt`. Each event gets its own page, which shows a countdown and sign-up before the day and results after it. `signup:` is team, solo, volunteer or none; sign-ups close the day before unless `closes:` says otherwise |
| A project | `gymkhana/projects/<name>.md` | Copy `_TEMPLATE.md.txt`. `kind:` is built, performed, made or changed. It shows on Projects and on its club's page. First names and class only |
| Elections, mentors, past councils | `gymkhana/council.yaml` | The Council page switches to election mode from the first stage's date until three weeks after the last. The council's names and photos stay in people.yaml |
| The Gymkhana's About page | `gymkhana/about.yaml` | Intro, who does what, values and the rulebook |
| Who made the site | `gymkhana/made-by.yaml` | Credits, what changed, house rules. Leave a name empty and the page says "To come" |
| Live from the clubs | `gymkhana/live.yaml` | Enviro's and Beacon's counters, VoiceFloor's motion of the month, ImagiLens' photo of the week, LoreBound's new writing. The sky over Jaipur works itself out |
| The club quiz | `gymkhana/join.yaml` | Each question has up to six answers; each answer gives 1 to 3 points to a few clubs. The three clubs with the most points are your matches. The questions under the application are here too |
| An event's results | the same file | After it's over, add `results`, `numbers`, `recap` and `photos`. The page switches to them by itself the day after |
| Who can join a club | `who:` in its file | Write it as "Classes VI to XII": the "Open to" filter on All clubs reads the class numbers from it |
| A club's few words for small lists | `short:` in its file | "robots and engineering", up to 40 letters |
| The question on a club's join form | `ask:` in its file | "What would you like to build?" |
| Where a club's applications go | `whatsapp:` in its file | The club's own WhatsApp number with 91 in front. Empty: the Gymkhana's number |
| A club's trophies | `trophies:` in its file | Each one: `title` (Winners), `event`, `year`, `medal` (gold, silver, bronze or award). The shelf shows once there's one |
| A club's photo | `photo:` in its file | C1 to C13 in photos.yaml, one per club |
| The polaroids on the Gymkhana home page | `pages/gymkhana.yaml` → `mosaic` | Up to four, each a photo ID and a short handwritten caption |

Club files we wrote ourselves carry `draft: true`. On the preview site they wear a red "Draft" tag, and every build lists
the drafts still waiting. When a club has checked its page, set `draft: false`.

Before launch, `python3 build.py gym-check` lists what the Gymkhana pages still need. GYMKHANA-LAUNCH.md has the steps, including pointing mcsgymkhana.in here.
