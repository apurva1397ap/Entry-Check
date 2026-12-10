"""Download the free, MIT-licensed Passport Index dataset and convert it into data/base.json.

Source: https://github.com/imorte/passport-index-data (scraped from passportindex.org).
Run by the weekly 'refresh-base' GitHub Action, or by hand:  python scripts/build_base.py
"""
import csv, io, json, datetime, pathlib, urllib.request

URL = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso2.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "base.json"

# Short codes keep the file small. Numbers = visa-free days.
CODE = {"visa free": "VF", "visa on arrival": "VOA", "e-visa": "EV", "eta": "ETA",
        "visa required": "VR", "no admission": "NA", "-1": "SELF"}

def main(local_csv=None):
    if local_csv:
        text = pathlib.Path(local_csv).read_text(encoding="utf-8")
    else:
        with urllib.request.urlopen(URL, timeout=60) as r:
            text = r.read().decode("utf-8")
    rows = list(csv.DictReader(io.StringIO(text)))
    codes = sorted({r["Passport"] for r in rows} | {r["Destination"] for r in rows})
    idx = {c: i for i, c in enumerate(codes)}
    matrix = {}
    for r in rows:
        v = r["Requirement"].strip()
        val = int(v) if v.isdigit() else CODE.get(v, "VR")
        matrix.setdefault(r["Passport"], [None] * len(codes))[idx[r["Destination"]]] = val
    for p in codes:
        matrix.setdefault(p, [None] * len(codes))[idx[p]] = "SELF"
    out = {"source": "Passport Index dataset (github.com/imorte/passport-index-data, MIT licence)",
           "fetched": datetime.date.today().isoformat(),
           "codes": codes, "m": matrix}
    old = OUT.read_text() if OUT.exists() else ""
    new = json.dumps(out, separators=(",", ":"))
    # Only rewrite if the data itself changed (ignore the date).
    if old:
        o = json.loads(old); o["fetched"] = out["fetched"]
        if json.dumps(o, separators=(",", ":")) == new:
            print("Base data unchanged."); return
    OUT.write_text(new)
    print(f"Wrote {OUT} with {len(codes)} countries.")

if __name__ == "__main__":
    import sys
    main(sys.argv[1] if len(sys.argv) > 1 else None)
