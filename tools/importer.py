"""
Henter de fire juleprogrammer (Google Sheets) og skriver assets/programs.js.

Kør igen, hvis Rasmus retter i regnearkene:
    python tools/importer.py

Kræver: pip install openpyxl
"""
import io
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "programs.js"
START_YEAR = 2026  # december hører til dette år, januar til året efter

SHEETS = {
    "keeper": "1NpplKW0yD9q0MdpVTyLNoLlUeQa13O6m",
    "back": "1CohNb19OwF0dvykhoyFwDzHwqXoP_PJU",
    "wing": "1Om-630l6nQu6Ftf977AbfZX6D4I_8gUv",
    "pivot": "1eQZ8eSCJAWTwl5XZLn5RvrFXLpZ0qKcG",
}

HEADER_KEYS = {
    "supersæt": "group",
    "øvelse": "name",
    "set": "sets",
    "reps": "reps",
    "reps / tid": "reps",
    "tempo": "tempo",
    "intensitet": "intensity",
    "pause": "pause",
    "rir / %": "load",
    "video / link": "video",
    "alternativ video / link": "alt",
}

DATE_RE = re.compile(r"(\d{1,2})/(\d{1,2})")
URL_RE = re.compile(r"https?://\S+")
YT_RE = re.compile(r"(?:youtube\.com/(?:shorts/|watch\?v=|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})")
CODE_RE = re.compile(r"^([A-Z]\d?)\)\s*")


def iso(d, m):
    y = START_YEAR if m >= 7 else START_YEAR + 1
    return date(y, m, d).isoformat()


def clean(v):
    if v is None:
        return ""
    if isinstance(v, float):
        return str(int(v)) if v.is_integer() else str(v).replace(".", ",")
    return re.sub(r"[ \t]+", " ", str(v)).strip()


def link_of(cell):
    text = clean(cell.value)
    url = cell.hyperlink.target if cell.hyperlink and cell.hyperlink.target else None
    if not url:
        m = URL_RE.search(text)
        url = m.group(0) if m else None
    if not text and not url:
        return None
    label = URL_RE.sub("", text).strip(" -|/")
    yt = YT_RE.search(url or "")
    return {"url": url, "yt": yt.group(1) if yt else None, "label": label or None}


def category(title):
    t = title.lower()
    for key, cat in (("styrke a", "sa"), ("styrke b", "sb"), ("styrke c", "sc"),
                     ("kondition a", "ka"), ("kondition b", "kb"), ("prehab", "ar"), ("restitution", "ar")):
        if t.startswith(key):
            return cat
    return "x"


def parse(ws):
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row))
    val = lambda r, c: clean(rows[r][c].value) if c < len(rows[r]) else ""

    title = val(0, 1)

    # Træningsplan øverst
    plan = []
    r = 2
    while r < len(rows) and val(r, 0):
        label, text = val(r, 0), val(r, 1)
        ds = DATE_RE.findall(label)
        rng = re.match(r"(\d{1,2})\s*[–-]\s*(\d{1,2})/(\d{1,2})", label)
        if rng:
            a, b, m = map(int, rng.groups())
            dates = [iso(d, m) for d in range(a, b + 1)]
        else:
            dates = [iso(int(d), int(m)) for d, m in ds]
        for d in dates:
            plan.append({"date": d, "label": text, "rest": "fri" in text.lower()})
        r += 1

    # Pas-blokke
    blocks = []
    r = 0
    while r < len(rows) - 1:
        a, b = val(r, 0), val(r, 1)
        if DATE_RE.search(a) and b and val(r + 1, 1).lower() == "øvelse":
            header = {}
            for c, cell in enumerate(rows[r + 1]):
                key = HEADER_KEYS.get(clean(cell.value).lower())
                if key:
                    header[c] = key
            block = {
                "title": b,
                "cat": category(b),
                "dates": [iso(int(d), int(m)) for d, m in DATE_RE.findall(a)],
                "notes": [],
                "items": [],
            }
            r += 2
            while r < len(rows):
                a2, b2 = val(r, 0), val(r, 1)
                if DATE_RE.search(a2) and b2 and r + 1 < len(rows) and val(r + 1, 1).lower() == "øvelse":
                    break
                if a2.lower().startswith("begreb"):
                    note = re.sub(r"^begreb(?:et|er)?:?\s*", "", a2, flags=re.I).strip()
                    note = note.replace("Capacity):", "Capacity:")
                    if note not in block["notes"]:
                        block["notes"].append(note)
                if b2:
                    item = {}
                    for c, key in header.items():
                        cell = rows[r][c]
                        if key in ("video", "alt"):
                            lk = link_of(cell)
                            if lk:
                                item[key] = lk
                        elif key == "group":
                            g = clean(cell.value)
                            if g.lower().startswith("supersæt"):
                                item["group"] = g
                        else:
                            v = clean(cell.value)
                            if v:
                                item[key] = v
                    lines = [x.strip() for x in str(rows[r][1].value).split("\n") if x.strip()]
                    name = lines[0]
                    m = CODE_RE.match(name)
                    item["code"] = m.group(1) if m else None
                    item["name"] = CODE_RE.sub("", name).strip()
                    notes = lines[1:]
                    pm = re.match(r"^(.*?)\s*\(((?:hvis)[^()]+)\)\s*$", item["name"], flags=re.I)
                    if pm:
                        item["name"] = pm.group(1).strip()
                        notes.insert(0, pm.group(2).strip())
                    if notes:
                        item["note"] = " ".join(notes)
                    item["warmup"] = item["name"].lower().startswith("opvarmning")
                    if item["warmup"]:
                        item["name"] = re.sub(r"^opvarmning\s*[:–-]?\s*", "", item["name"], flags=re.I) or item["name"]
                    block["items"].append(item)
                r += 1
            blocks.append(block)
            continue
        r += 1

    for i, bl in enumerate(blocks):
        bl["id"] = f"{bl['cat']}{'' if sum(1 for x in blocks[:i] if x['cat'] == bl['cat']) == 0 else '2'}"
    by_date = {d: bl["id"] for bl in blocks for d in bl["dates"]}
    for p in plan:
        p["block"] = None if p["rest"] else by_date.get(p["date"])
    return {"title": title, "plan": plan, "blocks": blocks}


def main():
    data = {}
    for pos, sid in SHEETS.items():
        url = f"https://docs.google.com/spreadsheets/d/{sid}/export?format=xlsx"
        with urllib.request.urlopen(url, timeout=30) as res:
            raw = res.read()
        wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True)
        data[pos] = parse(wb.worksheets[0])
        missing = [p["date"] for p in data[pos]["plan"] if not p["rest"] and not p["block"]]
        n_items = sum(len(b["items"]) for b in data[pos]["blocks"])
        print(f"{pos:7} {len(data[pos]['blocks'])} pas, {n_items} rækker, plan {len(data[pos]['plan'])} dage"
              + (f"  ADVARSEL: ingen pas til {missing}" if missing else ""))
    OUT.write_text(
        "/* Autogenereret af tools/importer.py — ret i regnearkene, ikke her. */\n"
        f"window.RH_PROGRAMS = {json.dumps({'imported': date.today().isoformat(), 'positions': data}, ensure_ascii=False, indent=1)};\n",
        encoding="utf-8",
    )
    print("skrev", OUT.relative_to(ROOT))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
