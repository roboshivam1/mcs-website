# Launching the new Gymkhana pages

The Gymkhana lives at **/gymkhana/** on the school site. Launching means three things: the content is
real, the school site itself is live at its domain, and **mcsgymkhana.in** forwards here.

## 1. See what's left

```
python3 build.py gym-check
```

It lists, in plain words, what the Gymkhana pages still need: drafts to check, photos to add, captains
and mentors, the WhatsApp number, events, projects, credits and handwriting scans. Work down it with the
Gymkhana team. The inputs doc (items 43 to 51) says what each one is.

Nothing marked `sample: true` ever reaches the live site, so leftover samples can't embarrass anyone.
Drafts do go live (without the "Draft" tag), which is why the team checks them first.

## 2. Walk through it on the preview

Open the preview site and visit, on a phone as well as a computer:

- /gymkhana/ · /gymkhana/clubs/ · every club page
- /gymkhana/events/ · an event page · sign up a test team (it only opens WhatsApp)
- /gymkhana/join/ · play the quiz · share the picture · send a test application
- /gymkhana/projects/ · /gymkhana/council/ · /gymkhana/about/ · /gymkhana/made-by/
- Turn on Lite mode in the footer and check nothing moves.

## 3. Point mcsgymkhana.in here

Do this **after** the school site is live at mcsjaipur.com.

The old site had these pages: `/`, `/about`, `/clubs` (with `#scitech`, `#cultural`, `#social`),
`/events` and `/team`. One rule forwards all of them:

1. Whoever owns **mcsgymkhana.in** adds it to the school's Cloudflare account (Add a domain, Free plan)
   and changes the nameservers at the registrar to the two Cloudflare gives. It takes up to a day.
2. In that domain's **DNS**, add two records so Cloudflare answers for it:
   `A  @  192.0.2.1  Proxied` and `A  www  192.0.2.1  Proxied`.
   (The address is a placeholder; Cloudflare's redirect answers before anything reaches it.)
3. In **Rules → Redirect Rules**, create a rule:
   - When incoming requests match: *Hostname* *is in* `mcsgymkhana.in www.mcsgymkhana.in`
   - Then: *Dynamic*, expression `concat("https://mcsjaipur.com/gymkhana", http.request.uri.path)`,
     status **301**, *Preserve query string* on.
4. Test: mcsgymkhana.in → /gymkhana/, mcsgymkhana.in/clubs#scitech → the Science & Tech clubs,
   mcsgymkhana.in/team → /gymkhana/council/ (that one is handled by the site's `_redirects`).

## 4. Tell people

- Update the Gymkhana's Instagram bio to mcsgymkhana.in (it keeps working, it just forwards).
- Pin a post or story: "New site. Take the club quiz."
- Ask each club captain to check their club's page once more and tell the web team what's wrong.
