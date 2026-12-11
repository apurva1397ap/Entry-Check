"""Builds one self-contained preview.html (data baked in) for sharing a quick demo. Not needed for GitHub Pages."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
html = (R / "index.html").read_text()
data = {("agent" if k == "agent_log" else k): json.loads((R / "data" / f"{k}.json").read_text()) for k in ("base", "rules", "forms", "apply", "travel", "changes", "reports", "agent_log", "vac")}
css = (R / "assets/style.css").read_text(); js = (R / "assets/app.js").read_text()
i18n = (R / "assets/i18n.js").read_text(); tools = (R / "assets/tools.js").read_text(); motion = (R / "assets/motion.js").read_text()
import base64
font = base64.b64encode((R / "assets/fonts/TwemojiCountryFlags.woff2").read_bytes()).decode()
css = css.replace('url("fonts/TwemojiCountryFlags.woff2")', 'url("data:font/woff2;base64,' + font + '")')
html = html.replace('<link rel="stylesheet" href="assets/style.css">', f"<style>{css}</style>")
html = html.replace('<script src="assets/motion.js"></script>', "<script>" + motion + "</script>")
html = html.replace('<script src="assets/i18n.js"></script>', "<script>" + i18n + "</script>")
html = html.replace('<script src="assets/tools.js"></script>', "<script>" + tools + "</script>")
html = html.replace('<script src="assets/app.js"></script>',
    "<script>window.__DATA__=" + json.dumps(data, separators=(",", ":")).replace("</", "<\\/") + ";</script>\n<script>" + js + "</script>")
out = R / "dist" / "preview.html"; out.parent.mkdir(exist_ok=True); out.write_text(html); print(out, len(html))
