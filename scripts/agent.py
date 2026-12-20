"""Entry Check daily update agent.

Every day it:
  1. Re-reads every official page behind the site's verified rules.
  2. If a page changed, asks Gemini (free tier) what changed and to propose exact edits,
     each backed by a word-for-word quote from the official page.
  3. Checks the proposal with hard safety gates (quote really on the page, numbers match,
     values valid) and a second, independent Gemini "fact-check".
  4. Applies safe, proven edits to data/rules.json by itself, logs them on the site's
     Updates page and RSS feed, and lets GitHub redeploy the site.
  5. Anything big or uncertain (a visa route ending, a change of visa type, a weak quote)
     goes to you as a GitHub issue with the ready-made edit, so one person checks it first.
  6. Tests every apply link; when an official page has moved to a new address on the
     same government website, it updates the link by itself.

Settings (GitHub repo > Settings > Secrets and variables > Actions):
  GEMINI_API_KEY  secret, free key from https://aistudio.google.com/apikey
  AGENT_MODE      variable, "safe" (default) or "all". In "all" mode even big changes are
                  applied automatically when both safety checks pass. Not recommended.
Run locally:  python scripts/agent.py --dry-run     (changes nothing, prints what it would do)
"""
import copy, datetime, difflib, json, os, pathlib, re, sys, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import watch  # page reading, snapshots, GitHub helpers

DATA, SNAP, TODAY = watch.DATA, watch.SNAP, watch.TODAY
DRY = "--dry-run" in sys.argv
MODE = os.environ.get("AGENT_MODE", "safe").strip().lower()
MIN_CONFIDENCE = 0.8
LOG = DATA / "agent_log.json"

# What the agent may change on a rule, and which changes count as "safe" to apply alone.
FIELDS = {
    "stay":                {"safe": True,  "type": str},
    "days":                {"safe": True,  "type": int, "min": 1, "max": 365},
    "conditions":          {"safe": True,  "type": list},
    "min_validity_months": {"safe": True,  "type": int, "min": 0, "max": 24},
    "status_note":         {"safe": True,  "type": str},
    "status":              {"safe": None,  "type": str, "enum": ["active", "change_announced", "ended"]},
    "result":              {"safe": False, "type": str, "enum": ["VF", "VOA", "EV", "ETA", "VR"]},
    "note":                {"safe": True,  "type": str},   # base corrections
    "set":                 {"safe": True,  "type": int, "min": 1, "max": 365},
}


def norm(s):
    s = str(s).lower().replace("’", "'").replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", " ", re.sub(r"[^\w%' -]", " ", s)).strip()


# ---------- the AI (Gemini free tier, or a fake for tests) ----------
_fake = None
_model = None
def _models(key):
    """Ask Google which models this key can use, best Flash model first."""
    try:
        with urllib.request.urlopen(f"https://generativelanguage.googleapis.com/v1beta/models?key={key}&pageSize=200", timeout=30) as r:
            ms = json.loads(r.read()).get("models", [])
    except Exception as e:
        print("Could not list Gemini models:", e); return []
    names = [m["name"].split("/", 1)[1] for m in ms if "generateContent" in m.get("supportedGenerationMethods", [])]
    flash = [n for n in names if "flash" in n and "lite" not in n and "image" not in n and "tts" not in n and "audio" not in n and "live" not in n]
    def score(n):
        v = re.findall(r"(\d+(?:\.\d+)?)", n)
        return (n.endswith("-latest") or n == "gemini-flash-latest", "preview" not in n and "exp" not in n, float(v[0]) if v else 0)
    return sorted(flash, key=score, reverse=True)


def _call(model, key, prompt):
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",
        data=json.dumps({"contents": [{"parts": [{"text": prompt}]}],
                         "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.loads(r.read())
    return json.loads(out["candidates"][0]["content"]["parts"][0]["text"])


_fake = None
def llm(prompt):
    global _fake, _model
    fake = os.environ.get("ENTRYCHECK_FAKE_LLM")
    if fake:
        if _fake is None: _fake = json.loads(pathlib.Path(fake).read_text())
        return _fake.pop(0) if _fake else None
    key = os.environ.get("GEMINI_API_KEY")
    if not key: return None
    tried = []
    candidates = [_model] if _model else [os.environ.get("GEMINI_MODEL") or "gemini-flash-latest"]
    while candidates:
        model = candidates.pop(0)
        if not model or model in tried: continue
        tried.append(model)
        for attempt in range(3):
            try:
                res = _call(model, key, prompt); _model = model; return res
            except urllib.error.HTTPError as e:
                if e.code in (404, 400) and not candidates and len(tried) < 6:
                    print(f"Gemini model '{model}' not available ({e.code}); looking for a current one")
                    candidates = [m for m in _models(key) if m not in tried][:4]
                    break
                if e.code in (429, 500, 503) and attempt < 2:
                    import time; time.sleep(30); continue
                print("Gemini error:", model, e); break
            except Exception as e:
                print("Gemini error:", model, e); break
    return None


def propose(rules_for_page, diff, page):
    return llm(f"""You maintain a travel visa website. An official government page changed.
Rules our site shows that depend on this page (JSON):
{json.dumps(rules_for_page, indent=1, ensure_ascii=False)}

What changed on the page (unified diff, '-' removed, '+' added):
{diff[:14000]}

The page now reads (start):
{page[:16000]}

Reply ONLY with JSON:
{{"relevant": true|false,
  "title": "short headline for a 'rule changes' list, e.g. 'UAE ends visa on arrival for Indians with UK residence'",
  "summary": "one or two plain-English sentences",
  "effective_date": "YYYY-MM-DD if the page states one, else empty",
  "confidence": 0.0-1.0,
  "edits": [{{"rule_id": "...", "field": "one of {sorted(FIELDS)}", "new_value": <value>,
             "evidence": "an exact sentence copied word-for-word from the page that proves this"}}]}}
Rules:
- relevant = it changes who qualifies, how long they can stay, the visa type, fees, documents or dates. Layout or wording tweaks are not relevant.
- Only propose edits the page clearly states. Never guess. If unsure, return no edits and confidence below 0.5.
- If a change starts in the future, set status to "change_announced" and put what changes and when in status_note; do not change the other fields yet.
- If the route no longer exists, set status to "ended".
- result codes: VF visa-free, VOA visa on arrival, EV eVisa, ETA electronic travel authorisation, VR visa required.""")


def fact_check(edits, page):
    return llm(f"""Be a strict fact-checker. Using ONLY the official page text below, say whether each proposed
edit to a visa website is fully supported. Reply ONLY with JSON:
{{"results": [{{"index": 0, "supported": true|false, "reason": "short"}}]}}

Proposed edits:
{json.dumps(edits, indent=1, ensure_ascii=False)}

Official page text:
{page[:24000]}""")


# ---------- safety gates ----------
def gate(edit, rule, page_norm):
    """Returns (ok, reason, safe)."""
    f = edit.get("field"); spec = FIELDS.get(f)
    if not rule: return False, "unknown rule id", False
    if not spec: return False, f"field '{f}' may not be changed by the agent", False
    v = edit.get("new_value")
    if spec["type"] is int:
        try: v = int(v)
        except Exception: return False, "value is not a number", False
        if not spec["min"] <= v <= spec["max"]: return False, "number out of range", False
    elif spec["type"] is list:
        if not isinstance(v, list) or not all(isinstance(x, str) and x.strip() for x in v): return False, "conditions must be a list of sentences", False
    elif not isinstance(v, str) or not v.strip(): return False, "empty value", False
    if "enum" in spec and v not in spec["enum"]: return False, f"'{v}' is not a valid {f}", False
    if v == rule.get(f): return False, "no change", False
    ev = norm(edit.get("evidence", ""))
    if len(ev) < 15: return False, "no proper quote from the page", False
    if ev not in page_norm: return False, "the quote is not on the official page", False
    if spec["type"] is int and not re.search(rf"\b{v}\b", ev) and not any(w in ev for w in NUMBER_WORDS.get(v, [])):
        return False, "the number is not in the quote", False
    safe = spec["safe"]
    if f == "status": safe = v in ("active", "change_announced")
    edit["new_value"] = v
    return True, "ok", bool(safe)


# Words that only appear when a page is talking about who may enter and how.
RELEVANT = re.compile(r"\b(visas?|e-?visas?|visa[- ]free|on arrival|exempt\w*|exemption|permits?|residen\w*|passports?|"
                      r"nationals|nationality|citizens of|holders of|eligib\w*|etias|travel authori[sz]ation|"
                      r"immigration|period of stay|days? (?:stay|visa)|stay of up to|up to \d+ days)\b", re.I)


NUMBER_WORDS = {7: ["seven"], 14: ["fourteen", "two weeks"], 15: ["fifteen"], 21: ["twenty-one", "three weeks"],
                30: ["thirty", "one month"], 45: ["forty-five"], 60: ["sixty", "two months"], 90: ["ninety", "three months"],
                180: ["one hundred and eighty", "six months"], 6: ["six"], 3: ["three"]}


# ---------- applying ----------
def all_rules(rules):
    return {r["id"]: r for r in rules["rules"] + rules.get("base_corrections", [])}


def apply_edits(idx, edits):
    for e in edits:
        r = idx[e["rule_id"]]
        r[e["field"]] = e["new_value"]
        r["verified"] = TODAY.isoformat()
        r["auto_updated"] = TODAY.isoformat()


NEW_CHANGES = []
def add_change(proposal, rules_for_page, url):
    countries = sorted({r.get("destination") for r in rules_for_page if r.get("destination")})
    NEW_CHANGES.append({"date": TODAY.isoformat(), "countries": countries,
                        "title": proposal.get("title") or "Official rule update",
                        "detail": (proposal.get("summary") or "") + " (Updated automatically from the official page.)",
                        "url": url, "auto": True})


def issue(title, body, labels=("watcher",)):
    """GitHub problems must never stop the agent from saving its work."""
    try: watch.open_issue(title, body, labels=labels)
    except Exception as e: print("Could not open GitHub issue:", title, "-", e)


def review_issue(url, proposal, edits, rejected, diff):
    lines = [f"**Official page:** {url}", "", f"### What changed\n{proposal.get('summary','')}",
             f"**Effective date:** {proposal.get('effective_date') or 'not stated'} · **AI confidence:** {proposal.get('confidence', '?')}", ""]
    if edits:
        lines += ["### Edits ready to apply (the agent held these back because they are big changes)",
                  "Check the quote on the official page, then copy each value into `data/rules.json` and set `verified` to today.", ""]
        for e in edits:
            lines += [f"- `{e['rule_id']}` → **{e['field']}** = `{json.dumps(e['new_value'], ensure_ascii=False)}`", f"  > {e.get('evidence','')}"]
    if rejected:
        lines += ["", "### Edits the agent rejected (failed a safety check)"] + [f"- `{e.get('rule_id')}` {e.get('field')}: {why}" for e, why in rejected]
    lines += ["", "<details><summary>Page diff</summary>", "", "```diff", diff[:40000], "```", "</details>"]
    issue(f"Review: {proposal.get('title') or urllib.parse.urlparse(url).netloc}", "\n".join(lines), labels=("watcher", "needs-review"))


# ---------- moved links ----------
def resolve(url):
    req = urllib.request.Request(url, headers={"User-Agent": watch.UA})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status < 400, r.geturl()
    except urllib.error.HTTPError as e:
        return e.code in (401, 403, 405, 429), url
    except Exception:
        return False, url


BAD_TARGET = re.compile(r"(404|error|not[-_]?found|login|signin|sign-in|captcha|denied|blocked|maintenance)", re.I)


def same_site(a, b):
    ha, hb = (urllib.parse.urlparse(x).netloc.lower().removeprefix("www.") for x in (a, b))
    return ha == hb or ha.endswith("." + hb) or hb.endswith("." + ha)


def fix_links(log, fails):
    moved = {}
    for url in watch.apply_links():
        ok, final = resolve(url)
        key = "link:" + url
        if not ok:
            fails[key] = {"count": fails.get(key, {}).get("count", 0) + 1, "error": "link not reachable", "last": TODAY.isoformat()}; continue
        fails.pop(key, None)
        fp = urllib.parse.urlparse(final)
        if (final != url and final.startswith("https://") and same_site(url, final) and fp.path not in ("", "/")
                and not BAD_TARGET.search(fp.path + "?" + fp.query)):
            moved[url] = final
    if moved:
        for f in ("apply.json", "forms.json", "rules.json", "travel.json", "vac.json"):
            p = DATA / f
            if not p.exists(): continue
            t = p.read_text(); t2 = t
            for a, b in moved.items(): t2 = t2.replace(f'"{a}"', f'"{b}"')
            if t2 != t and not DRY: p.write_text(t2)
        log["links_fixed"] = [{"from": a, "to": b} for a, b in moved.items()]


# ---------- main ----------
def main():
    src, rules = watch.sources()
    before = copy.deepcopy(rules)
    idx = all_rules(rules)
    fails = json.loads(watch.FAILS.read_text()) if watch.FAILS.exists() else {}
    log = {"run": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "mode": MODE,
           "pages": len(src), "unchanged": 0, "updated": [], "review": [], "ignored": [], "links_fixed": [], "unreadable": []}

    for url, rs in src.items():
        try:
            check_page(url, rs, idx, fails, log)
        except Exception as e:  # one odd page must not stop the others
            print("ERROR on", url, e); log["review"].append({"url": url, "why": f"agent error: {e}"})

    finish(rules, before, idx, fails, log)


def check_page(url, rs, idx, fails, log):
    if True:
        snap = SNAP / f"{watch.slug(url)}.txt"
        try:
            text = watch.page_text(url); fails.pop(url, None)
        except Exception as e:
            fails[url] = {"count": fails.get(url, {}).get("count", 0) + 1, "error": str(e)[:200], "last": TODAY.isoformat()}
            log["unreadable"].append(url); print("FAIL", url, e); return
        if not text.strip(): return
        if watch.looks_blocked(text):
            fails[url] = {"count": fails.get(url, {}).get("count", 0) + 1, "error": "the site showed a block or error page instead of the real page", "last": TODAY.isoformat()}
            log["unreadable"].append(url); print("BLOCKED", url); return
        if snap.exists() and watch.looks_blocked(snap.read_text()):
            snap.unlink()  # the saved copy was an error page: start again from the real page
        if not snap.exists():
            if not DRY: snap.write_text(text)
            print("baseline saved", url); return
        old = snap.read_text()
        if old == text:
            log["unchanged"] += 1
            for r in rs: r["checked"] = TODAY.isoformat()
            return
        diff = "\n".join(difflib.unified_diff(old.splitlines(), text.splitlines(), "before", "after", lineterm="", n=1))
        if not DRY: snap.write_text(text)
        # Only changed lines that talk about entry rules count. Everything else is page noise.
        changed = [l[1:] for l in diff.splitlines() if l[:1] in "+-" and not l.startswith(("+++", "---"))]
        names = {n.lower() for r in rs for n in (r.get("destination_name") or "",) if n}
        if not any(RELEVANT.search(l) or any(n in l.lower() for n in names) for l in changed):
            for r in rs: r["checked"] = TODAY.isoformat()
            log["ignored"].append({"url": url, "why": "only page layout or unrelated text changed"})
            print("noise only", url); return
        ids = [r["id"] for r in rs]
        prop = propose(rs, diff, text)
        if prop is None:
            issue(f"Check: official page changed ({', '.join(ids) or urllib.parse.urlparse(url).netloc})",
                             f"**Page:** {url}\n\nThe agent couldn't reach Gemini, so please read this change yourself.\n\n```diff\n{diff[:40000]}\n```")
            log["review"].append({"url": url, "why": "AI unavailable"}); return
        if not prop.get("relevant"):
            for r in rs: r["checked"] = TODAY.isoformat()
            log["ignored"].append({"url": url, "why": prop.get("summary", "cosmetic change")}); return

        page_norm = norm(text)
        passed, rejected = [], []
        for e in prop.get("edits") or []:
            if e.get("rule_id") not in ids: rejected.append((e, "rule does not use this page")); continue
            ok, why, safe = gate(e, idx.get(e.get("rule_id")), page_norm)
            (passed.append((e, safe)) if ok else rejected.append((e, why)))
        checked = fact_check([e for e, _ in passed], text) if passed else None
        verdict = {x.get("index"): x.get("supported") for x in (checked or {}).get("results", [])}
        auto, hold = [], []
        for i, (e, safe) in enumerate(passed):
            if verdict.get(i) is not True: rejected.append((e, "the fact-check could not confirm it")); continue
            (auto if (safe or MODE == "all") and float(prop.get("confidence", 0)) >= MIN_CONFIDENCE else hold).append(e)

        if auto:
            apply_edits(idx, auto); add_change(prop, rs, url)
            log["updated"].append({"title": prop.get("title"), "rules": sorted({e["rule_id"] for e in auto}), "url": url,
                                   "edits": [{"rule": e["rule_id"], "field": e["field"], "value": e["new_value"]} for e in auto]})
            print("AUTO-UPDATED", url, [(e["rule_id"], e["field"]) for e in auto])
        if hold or rejected or not (prop.get("edits") or []):
            review_issue(url, prop, hold, rejected, diff)
            log["review"].append({"url": url, "title": prop.get("title"), "why": "big change held for a person" if hold else "AI found a change but could not prove an exact edit"})

def finish(rules, before, idx, fails, log):
    fix_links(log, fails)
    bad = {u: v for u, v in fails.items() if v["count"] >= watch.FAIL_THRESHOLD}
    if bad:
        issue("Watcher: some official pages could not be read",
                         "These official pages or apply links failed several days in a row. Please open each one and fix the link in data/ if it has moved:\n\n" +
                         "\n".join(f"- {u.replace('link:', '')}" for u in sorted(bad)))
    stale = [r for r in idx.values() if (TODAY - datetime.date.fromisoformat(r["verified"])).days > watch.RECHECK_DAYS
             and r.get("checked") != TODAY.isoformat()]
    if stale:
        issue("Re-check due: rules not verified for 90+ days",
                         "\n".join(f"- `{r['id']}`: last verified {r['verified']}: {r['source_url']}" for r in stale))

    if DRY:
        print(json.dumps(log, indent=1, ensure_ascii=False)); return
    watch.FAILS.write_text(json.dumps(fails, indent=1))
    if rules != before:
        (DATA / "rules.json").write_text(json.dumps(rules, indent=1, ensure_ascii=False) + "\n")
    if NEW_CHANGES:
        p = DATA / "changes.json"; ch = json.loads(p.read_text())
        ch["changes"] = NEW_CHANGES + ch["changes"]
        p.write_text(json.dumps(ch, indent=1, ensure_ascii=False) + "\n")
    hist = json.loads(LOG.read_text()) if LOG.exists() else {"runs": []}
    hist["last_run"] = log["run"]; hist["runs"] = ([log] + hist.get("runs", []))[:30]
    LOG.write_text(json.dumps(hist, indent=1, ensure_ascii=False) + "\n")
    print(f"Done. {len(log['updated'])} auto-updated, {len(log['review'])} sent for review, {log['unchanged']} unchanged, "
          f"{len(log['links_fixed'])} links fixed, {len(log['unreadable'])} unreadable.")


if __name__ == "__main__":
    main()
