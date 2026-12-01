# mcsjaipur.com

The Malviya Convent School website: a static site built with Python and Jinja, hosted on Cloudflare Pages.

```
content/     what the site says: site.yaml (settings, WhatsApp, nav), school.yaml (facts), photos.yaml (photo slots)
content/photos/   real photos, named by their slot ID (P1.jpg, K4.jpg ...). A slot without a file shows a placeholder
templates/   Jinja layouts: base, partials (header, footer, macros), pages (one file per page)
assets/      site CSS and JS
brand/       the mcs-brand repo (git submodule): fonts, colour tokens, crest, patterns
build.py     content + templates + assets + brand -> dist/
```

## Run it locally

```bash
git clone --recurse-submodules https://github.com/<you>/mcs-website.git
cd mcs-website
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python build.py serve
```

Open http://localhost:8000. Every saved change rebuilds the site; refresh the browser.

`python build.py` builds once into `dist/`. Preview builds tell search engines not to index the site;
`python build.py --production` (or `SITE_ENV=production`) builds for the live domain.

## Photos

Photo slot IDs match the "MCS Website · Inputs and Photo List" doc. To place a photo, save it as
`content/photos/<ID>.jpg` (or .png, .webp, .avif) and rebuild. `build.py` lists the slots still showing placeholders.

## WhatsApp

Every "Ask the office" button is a WhatsApp click-to-chat link (`wa.me`) to the number in `content/site.yaml`,
with the question already typed. Change the number or the quick questions there.

## Deploys

Pushing to `main` builds and deploys to Cloudflare Pages (`.github/workflows/deploy.yml`).
Other branches and pull requests get their own preview address.

## Content

What each content file holds, and how to edit it: [CONTENT.md](CONTENT.md). `content_model.py` defines and checks every field; `python build.py check` runs the checks alone.

## Forms

Every form on the site (admissions enquiry, campus visit, Join a club) ends in WhatsApp: the browser writes the message, with a reference number, and opens a chat with the school's number for the parent to press Send. There is no server to run. The logic is in `assets/js/wa.js`.

## Checking the site

After `python3 build.py`, run `python3 tools/audit.py`. It reads every built page and lists, in plain
words, broken links and anchors, missing titles, descriptions and link previews, images without alt
text, heading jumps, duplicate ids and buttons a screen reader can't name. GitHub runs it on every push
too (a warning, not a blocker). `python3 build.py gym-check` lists what the Gymkhana still needs.

The build also trims every font to the characters the site uses and makes phone-sized copies of every
photo, so pages stay light without anyone resizing anything by hand.
