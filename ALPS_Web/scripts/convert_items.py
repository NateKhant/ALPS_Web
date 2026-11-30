"""Convert the Item Draft spreadsheets into the data files the website uses.

Usage (from the ALPS_Web folder):
    python3 scripts/convert_items.py

Reads:
    ../Item Draft/AI Use practices_Draft v1.xlsx   (Part A)
    ../Item Draft/Knowledge Test_Draft v1.xlsx     (Part B)
Writes:
    content/item-bank.json   - the whole item bank: Part A, Part B and the answer key

The item bank is read on the server only (src/server/item-bank.ts). The browser
receives a copy with the answers removed, so the key never leaves the server.

Standard library only (no openpyxl needed). Re-run after every item revision.
"""
import hashlib
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRAFT = ROOT.parent / "Item Draft"
PART_A_FILE = DRAFT / "AI Use practices_Draft v1.xlsx"
PART_B_FILE = DRAFT / "Knowledge Test_Draft v1.xlsx"

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
T = "{%s}t" % NS["m"]

# Short codes for constructs, matched by the start of the section header text.
CONSTRUCT_CODES = {
    "General AI Concepts": "GA",
    "ML Foundations": "ML",
    "GenAI Interaction": "GI",
    "Critical Evaluation": "CE",
    "Ethics": "ET",
    "Reflective Use": "RU",
    "Cautious Use": "CU",
}


def read_first_sheet(path):
    """Return rows as dicts {column_letter: text} for the first worksheet."""
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter(T)))
    rows = []
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    for row in sheet.iter("{%s}row" % NS["m"]):
        cells = {}
        for c in row.findall("m:c", NS):
            col = re.match(r"[A-Z]+", c.get("r")).group(0)
            v = c.find("m:v", NS)
            t = c.get("t")
            if t == "s" and v is not None:
                val = shared[int(v.text)]
            elif t == "inlineStr":
                val = "".join(x.text or "" for x in c.iter(T))
            else:
                val = v.text if v is not None else ""
            if val and val.strip():
                cells[col] = val.strip()
        if cells:
            rows.append(cells)
    return rows


def section_name(header):
    """'General AI Concepts  (6 items)  —  ...' -> ('General AI Concepts', 'GA')."""
    name = re.split(r"\s*\(", header, maxsplit=1)[0].strip()
    for key, code in CONSTRUCT_CODES.items():
        if name.startswith(key):
            return name, code
    sys.exit(f"Unknown section header: {header!r}. Add it to CONSTRUCT_CODES.")


def parse_options(text):
    """Split 'A. ...\\nB. ...\\nC. ...\\nD. I don't know' into a dict."""
    opts = {}
    for line in re.split(r"\r?\n", text):
        m = re.match(r"\s*([A-D])\.\s*(.+)", line)
        if m:
            opts[m.group(1)] = m.group(2).strip()
    return opts


def parse_part_a():
    rows = read_first_sheet(PART_A_FILE)
    stem, current, items, subscales = None, None, [], []
    for r in rows[1:]:  # skip header row
        a = r.get("A", "")
        if a.lower().startswith("stem:"):
            stem = a.split(":", 1)[1].strip()
        elif "B" not in r:  # section header
            name, code = section_name(a)
            current = code
            subscales.append({"code": code, "name": name})
        else:
            items.append({"id": a, "subscale": current, "text": r["B"]})
    if not stem or len(items) == 0:
        sys.exit("Part A: could not find the stem or items.")
    return {"stem": stem, "subscales": subscales, "items": items}


def parse_part_b():
    rows = read_first_sheet(PART_B_FILE)
    current, constructs, items = None, [], []
    for r in rows[1:]:
        a = r.get("A", "")
        if "D" not in r:  # section header
            name, code = section_name(a)
            current = code
            constructs.append({"code": code, "name": name})
            continue
        opts = parse_options(r["E"])
        answer = r["F"].strip().upper()
        if set(opts) != {"A", "B", "C", "D"} or answer not in ("A", "B", "C"):
            sys.exit(f"Part B item {a}: expected options A-D and answer A-C, got {sorted(opts)} / {answer}")
        items.append({
            "id": a,
            "construct": current,
            "stem": r["D"],
            # Only the three content options; 'I don't know' is added by the app, always last.
            "options": [{"key": k, "text": opts[k]} for k in ("A", "B", "C")],
            "answer": answer,
        })
    return {"constructs": constructs, "items": items}


def main():
    bank = {"partA": parse_part_a(), "partB": parse_part_b()}
    ids = [i["id"] for i in bank["partA"]["items"] + bank["partB"]["items"]]
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        sys.exit(f"Duplicate item ids: {dupes}")

    # The version is a fingerprint of the content. It is saved with every response,
    # so each student's data can be traced to the exact items they saw.
    body = json.dumps(bank, sort_keys=True, ensure_ascii=False)
    bank = {"version": hashlib.sha256(body.encode("utf-8")).hexdigest()[:12], **bank}

    out = ROOT / "content" / "item-bank.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(bank, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    counts = {}
    for i in bank["partB"]["items"]:
        counts[i["construct"]] = counts.get(i["construct"], 0) + 1
    print(f"Item bank version {bank['version']} -> {out.relative_to(ROOT)}")
    print(f"Part A: {len(bank['partA']['items'])} items, subscales {[s['code'] for s in bank['partA']['subscales']]}")
    print(f"Part B: {len(bank['partB']['items'])} items, per construct {counts}")


if __name__ == "__main__":
    main()
