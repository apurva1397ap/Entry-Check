# Entry Check

A free travel-entry checker that counts the visas and residence permits you already hold, not just your passport.

**Example:** an Indian passport holder living in the UK gets *visa required* for Georgia on the passport alone, but with a UK residence permit gets **visa-free for 90 days**. This site shows that, plus the arrival forms to fill in before landing, and links every answer to the official source.

## How it works

| Part | What it does | File |
|---|---|---|
| Website | Two tools: "Check a trip" and "Where can I go?" | `index.html`, `assets/` |
| General data | Free global passport → destination table for 199 countries (open MIT dataset), refreshed weekly | `data/base.json` |
| Verified rules | Hand-checked "passport + visa/residence" rules with official links and "last checked" dates | `data/rules.json` |
| How to apply | Official application link, step-by-step guide and document checklist for 43 destinations (plus general steps for every other country) | `data/apply.json` |
| Travel tools data | Schengen money amounts, transit rules, cash limits, plugs and emergency numbers, embassy links, readiness questions | `data/travel.json` |
| Rule changes | The "Updates" page and RSS feed (`feed.xml`, built automatically) | `data/changes.json` |
| Traveller reports | Approved "I just travelled" reports | `data/reports.json` |
| Arrival forms | Digital arrival cards and ETAs (TDAC, MDAC, SG Arrival Card, eTravel, UK ETA, ESTA…) | `data/forms.json` |
| Daily update agent | Re-reads each official page every day. When one changes, Gemini (free) proposes exact edits backed by word-for-word quotes; edits that pass the safety checks and a second AI fact-check are applied automatically, and big ones go to a GitHub Issue for review. It also fixes moved apply links. | `scripts/agent.py` (uses `scripts/watch.py`), `.github/workflows/update-agent.yml`, log in `data/agent_log.json` |

All of this runs free on GitHub (Pages + Actions). Automatic edits are marked "auto" on the site and can be undone from the file history. Test locally without keys: `python scripts/agent.py --dry-run`.

## What's on the site

- **Check a trip**: visa answer, official apply link, steps, documents, forms, traveller reports
- **Where can I go?**: every country your passport + documents unlock
- **Trip planner**: several countries in one go, plane-change (transit) checks, and a "best order" tip for getting visas; **Family mode** for mixed-passport families
- **Tools**: trip budget calculator, visa readiness self-check, money calculator, cover letter & itinerary generator, Schengen 90/180 calculator, expiry reminders, official waiting-time links
- **Guides**: arrival-day checklist, inviting family or friends to any country (with invitation letter), students abroad, lost passport, cash rules
- **Updates**: rule changes, follow countries, RSS, traveller reports
- Menus in English, Hindi and Gujarati (`assets/i18n.js`)

## Switch on two extras (optional)

At the top of `assets/tools.js`:
- `REPO: "yourname/entry-check"`: lets travellers send trip reports (they arrive as GitHub issues labelled `traveller-report`; copy good ones into `data/reports.json`).
- `SIGNUP_URL`: link to a free email-list signup (e.g. Buttondown) to offer email alerts.

## Everyday jobs

- **Approve a held-back change:** open the "Review: …" issue the agent created → read the official page → edit `data/rules.json` (pencil icon on GitHub) → set `"verified"` to today's date → Commit. The site updates itself in about a minute.
- **Add a new rule:** copy an existing rule block in `data/rules.json`, change the countries, wording and official link, and commit.
- **Log a rule change:** after approving one, add a line at the top of `data/changes.json`. It shows on the Updates page and in the RSS feed.
- **Add an application guide:** copy a country block in `data/apply.json`, change the official link, steps and documents.
- **Add an arrival form:** add a line to `data/forms.json`.
- **Rename the site:** change `SITE_NAME` at the top of `assets/app.js` and the `<title>` in `index.html`.

## Credits

General data: [Passport Index dataset](https://github.com/imorte/passport-index-data) (MIT licence). Not legal advice; always confirm on the official source.
