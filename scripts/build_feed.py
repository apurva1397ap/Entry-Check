"""Builds feed.xml (RSS) from data/changes.json. Runs automatically before each deploy."""
import json, pathlib, html, datetime
R = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((R / "data/changes.json").read_text())
items = []
for c in sorted(d.get("changes", []), key=lambda x: x["date"], reverse=True)[:50]:
    dt = datetime.datetime.strptime(c["date"], "%Y-%m-%d").strftime("%a, %d %b %Y 00:00:00 +0000")
    items.append(f"<item><title>{html.escape(c['title'])}</title><link>{html.escape(c['url'])}</link><guid isPermaLink=\"false\">{html.escape(c['date']+c['title'])}</guid><pubDate>{dt}</pubDate><description>{html.escape(c['detail'])}</description></item>")
xml = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Entry Check: visa rule changes</title><link>./</link><description>Changes to visa and entry rules tracked by Entry Check.</description>' + "".join(items) + "</channel></rss>\n"
(R / "feed.xml").write_text(xml); print("feed.xml with", len(items), "items")
