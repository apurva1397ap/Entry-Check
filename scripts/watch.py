"""Daily watcher: re-reads every official source page behind our verified rules,
spots changes, asks Gemini (free tier) whether the change matters, and opens a
GitHub Issue for a human to approve. It never edits rules by itself.

Runs from .github/workflows/watch-rules.yml. Needs (as GitHub secrets / env):
  GITHUB_TOKEN       - provided automatically by GitHub Actions
  GITHUB_REPOSITORY  - provided automatically ("you/your-repo")
  GEMINI_API_KEY     - optional, free key from https://aistudio.google.com/apikey
  GEMINI_MODEL       - optional, defaults to gemini-flash-latest
Run locally without any keys:  python scripts/watch.py --dry-run
"""
import datetime, difflib, hashlib, html.parser, json, os, pathlib, re, sys, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SNAP = DATA / "snapshots"
SNAP.mkdir(parents=True, exist_ok=True)
FAILS = SNAP / "_failures.json"
DRY = "--dry-run" in sys.argv
TODAY = datetime.date.today()
RECHECK_DAYS = 90          # open a "re-check due" issue when a rule hasn't been verified for this long
FAIL_THRESHOLD = 3         # report a page only after it fails this many runs in a row
UA = "Mozilla/5.0 (compatible; EntryCheckWatcher/1.0; +https://github.com)"


class TextExtractor(html.parser.HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "head", "nav", "footer", "aside", "form", "button", "select"}
    def __init__(self):
        super().__init__(); self.out = []; self.skip = 0
        self.article = []; self.in_article = 0; self.article_done = False
    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP: self.skip += 1
        if tag == "article" and not self.article_done: self.in_article += 1
        if tag in ("p", "li", "br", "tr", "h1", "h2", "h3", "h4", "div", "td"):
            self.out.append("\n")
            if self.in_article: self.article.append("\n")
    def handle_endtag(self, tag):
        if tag in self.SKIP and self.skip: self.skip -= 1
        if tag == "article" and self.in_article:
            self.in_article -= 1
            if not self.in_article: self.article_done = True
    def handle_data(self, data):
        if self.skip: return
        self.out.append(data)
        if self.in_article: self.article.append(data)


# Lines that change on every visit and say nothing about visa rules.
NOISE = re.compile(
    r"(\bviews?\b|\d{1,2}:\d{2}|copyright|©|cookie|\b\d+\s*(?:s|m|h|hr|hrs|hours?|mins?|minutes?|days?|weeks?)\s+ago\b"
    r"|^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+\d{1,2}(?:st|nd|rd|th)?\s+[a-z]+\s+\d{4}$"
    r"|^[a-z/_]+\s+(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,"
    r"|share this|follow us|subscribe|newsletter|advertisement|related (?:news|articles|stories)|read more|most read|trending)", re.I)
TOKEN = re.compile(r"^[A-Za-z0-9_.:/=+-]{10,}$")  # session ids, hashes, tracking codes


def clean_lines(text):
    out = []
    for l in text.split("\n"):
        l = re.sub(r"\s+", " ", l).strip()
        if len(l) <= 2 or NOISE.search(l): continue
        if TOKEN.match(l) and re.search(r"\d", l) and re.search(r"[A-Za-z]", l): continue
        out.append(l)
    return "\n".join(out)


def page_text(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=40) as r:
        raw = r.read(3_000_000).decode(r.headers.get_content_charset() or "utf-8", "replace")
    p = TextExtractor(); p.feed(raw)
    art = clean_lines("".join(p.article))
    # News sites: watch only the article itself, not the sidebars and headline lists around it.
    if len(art) > 400: return art
    return clean_lines("".join(p.out))


# A page that only says "access denied" or "turn off your VPN" is not the real page.
BLOCKED = re.compile(r"(verifying your browser|checking your browser|incident id|security check|access denied|vpn or proxy|verify you are (?:a )?human|are you a robot|enable javascript|captcha|"
                     r"this site can.t be reached|403 forbidden|request (?:was )?blocked|attention required|just a moment)", re.I)


def looks_blocked(text):
    return len(text) < 1500 and bool(BLOCKED.search(text))


def slug(url):
    host = urllib.parse.urlparse(url).netloc.replace("www.", "")
    return re.sub(r"[^a-z0-9]+", "-", host.lower()) + "-" + hashlib.sha1(url.encode()).hexdigest()[:8]


def apply_links():
    """Every 'apply' or form link shown on the site, so we can spot dead links."""
    links = set()
    for f in ("apply.json", "forms.json", "rules.json", "travel.json", "vac.json"):
        path = DATA / f
        if not path.exists(): continue
        for u in re.findall(r'"(?:apply_url|url|info_url|checklist_url|guide|source_url|book_url)":\s*"(https?://[^"]+)"', path.read_text()):
            links.add(u)
    return sorted(links)


def link_ok(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status < 400
    except urllib.error.HTTPError as e:
        return e.code in (401, 403, 405, 429)  # page exists but blocks robots
    except Exception:
        return False


def sources():
    rules = json.loads((DATA / "rules.json").read_text())
    src = {}
    for r in rules["rules"] + rules.get("base_corrections", []):
        src.setdefault(r["source_url"], []).append(r)
    extra = DATA / "extra_sources.json"
    if extra.exists():
        for url in json.loads(extra.read_text()).get("urls", []):
            src.setdefault(url, [])
    return src, rules


# ---------- GitHub ----------
def gh(method, path, body=None):
    if DRY or not os.environ.get("GITHUB_TOKEN"):
        print(f"[dry-run] {method} {path}\n{json.dumps(body, indent=1)[:1500] if body else ''}"); return {}
    req = urllib.request.Request(f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}{path}",
                                 data=json.dumps(body).encode() if body else None, method=method,
                                 headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                                          "Accept": "application/vnd.github+json", "User-Agent": "entry-check-watcher"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def open_issue(title, body, labels=("watcher",)):
    existing = gh("GET", "/issues?state=open&labels=watcher&per_page=100") or []
    for i in existing if isinstance(existing, list) else []:
        if i.get("title") == title:
            # Only comment when something is different, so you don't get the same email every day.
            comments = gh("GET", f"/issues/{i['number']}/comments?per_page=100") or []
            last = comments[-1].get("body") if isinstance(comments, list) and comments else i.get("body")
            if (last or "").strip() != body.strip():
                gh("POST", f"/issues/{i['number']}/comments", {"body": body})
            return
    gh("POST", "/issues", {"title": title, "body": body, "labels": list(labels)})


# ---------- Gemini (free tier) ----------
def ask_gemini(rules_for_page, diff):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return None
    model = os.environ.get("GEMINI_MODEL", "gemini-flash-latest")
    prompt = f"""You help keep a travel visa website accurate. An official government page changed.
Here are the rules our site currently shows that rely on this page (JSON):
{json.dumps(rules_for_page, indent=1)}

Here is what changed on the page (unified diff, '-' removed, '+' added):
{diff[:12000]}

Answer ONLY with JSON: {{"relevant": true/false, "summary": "one or two plain-English sentences on what changed",
"rule_ids": ["ids affected"], "suggested_change": "exactly what to edit in the rule, or empty", "effective_date": "if stated, else empty"}}
"relevant" means it could change who qualifies, how long they can stay, fees, documents or dates. Cosmetic edits are not relevant."""
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",
        data=json.dumps({"contents": [{"parts": [{"text": prompt}]}],
                         "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.loads(r.read())
        return json.loads(out["candidates"][0]["content"]["parts"][0]["text"])
    except Exception as e:  # never let the AI step stop the watcher
        print("Gemini error:", e); return None


def main():
    src, rules = sources()
    fails = json.loads(FAILS.read_text()) if FAILS.exists() else {}
    changed = 0
    for url, rs in src.items():
        f = SNAP / f"{slug(url)}.txt"
        try:
            text = page_text(url)
            fails.pop(url, None)
        except Exception as e:
            fails[url] = {"count": fails.get(url, {}).get("count", 0) + 1, "error": str(e)[:200], "last": TODAY.isoformat()}
            print("FAIL", url, e); continue
        if not text.strip():
            continue
        if not f.exists():
            f.write_text(text); print("baseline saved", url); continue
        old = f.read_text()
        if old == text:
            print("same", url); continue
        diff = "\n".join(difflib.unified_diff(old.splitlines(), text.splitlines(), "before", "after", lineterm="", n=1))
        f.write_text(text); changed += 1
        ids = [r["id"] for r in rs]
        ai = ask_gemini(rs, diff)
        if ai is not None and not ai.get("relevant"):
            print("changed but AI says not relevant:", url, ai.get("summary")); continue
        body = [f"**Page:** {url}", f"**Rules that rely on it:** {', '.join('`'+i+'`' for i in ids) or '(extra source)'}", ""]
        if ai:
            body += [f"### AI summary (please verify)\n{ai.get('summary','')}",
                     f"**Suggested change:** {ai.get('suggested_change') or '—'}",
                     f"**Effective date:** {ai.get('effective_date') or '—'}", ""]
        else:
            body += ["_No AI summary (add a GEMINI_API_KEY secret to get one). Read the diff below._", ""]
        body += ["### What changed on the page", "```diff", diff[:50000], "```", "",
                 "### How to approve",
                 "1. Open the page above and read the official wording.",
                 "2. If the rule needs changing, edit `data/rules.json` on GitHub (pencil icon), update the rule and set `verified` to today's date.",
                 "3. If nothing needs changing, just set `verified` to today's date, or close this issue.",
                 "The site redeploys automatically after you save."]
        open_issue(f"Check: official page changed ({', '.join(ids) or urllib.parse.urlparse(url).netloc})", "\n".join(body))

    for url in apply_links():
        key = "link:" + url
        if link_ok(url):
            fails.pop(key, None)
        else:
            fails[key] = {"count": fails.get(key, {}).get("count", 0) + 1, "error": "link not reachable", "last": TODAY.isoformat()}

    bad = {u: v for u, v in fails.items() if v["count"] >= FAIL_THRESHOLD}
    if bad:
        open_issue("Watcher: some official pages could not be read",
                   "These official pages or apply links failed several days in a row (the site may be down, have moved, or block robots). Please open each one by hand and fix the link in data/ if it has moved:\n\n" +
                   "\n".join(f"- {u.replace('link:', '')}: {v['error']} (failed {v['count']} runs)" for u, v in bad.items()))
    FAILS.write_text(json.dumps(fails, indent=1))

    stale = [r for r in rules["rules"] + rules.get("base_corrections", [])
             if (TODAY - datetime.date.fromisoformat(r["verified"])).days > RECHECK_DAYS]
    if stale:
        open_issue("Re-check due: rules not verified for 90+ days",
                   "Please re-read the official page for each rule and update its `verified` date:\n\n" +
                   "\n".join(f"- `{r['id']}`: last checked {r['verified']}: {r['source_url']}" for r in stale))
    print(f"Done. {changed} page(s) changed, {len(bad)} unreadable, {len(stale)} stale.")


if __name__ == "__main__":
    main()
