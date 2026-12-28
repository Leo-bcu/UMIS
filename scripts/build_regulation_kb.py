#!/usr/bin/env python3
"""
Extract structured regulatory risk & handling measures from:
  docs/地下矿井点位_生产活动_危害与风险_中国.xlsx
into:
  src/data/mineRegulationKB.json

Uses Python stdlib only (zipfile + xml.etree.ElementTree) so anyone in the repo
can regenerate the knowledge base without installing openpyxl/pandas.
"""

from __future__ import annotations

import json
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
XLSX_PATH = ROOT / "docs" / "地下矿井点位_生产活动_危害与风险_中国.xlsx"
OUT_PATH = ROOT / "src" / "data" / "mineRegulationKB.json"

NS = {
    "main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

SOURCE_SHORT_NAMES = {
    "S01": "《煤矿安全规程（2025年版）》",
    "S02": "2026年注安【煤矿】官方教材",
    "S03": "2026版中级安全工程师教材-金属非金属矿山专业实务",
    "S04": "矿山重大灾害治理关键环节和风险防控重点",
}


def load_xlsx_sheets(xlsx_path: Path) -> dict[str, list[dict[str, str]]]:
    sheets: dict[str, list[dict[str, str]]] = {}
    with zipfile.ZipFile(xlsx_path) as z:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("main:si", NS):
                shared_strings.append("".join(t.text or "" for t in si.findall(".//main:t", NS)))

        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}

        for sh in wb.findall(".//main:sheet", NS):
            name = sh.attrib["name"]
            rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            target = "xl/" + rel_map[rid].lstrip("/").replace("xl/", "")
            root = ET.fromstring(z.read(target))
            rows: list[dict[str, str]] = []
            for row_el in root.findall(".//main:sheetData/main:row", NS):
                row_dict: dict[str, str] = {}
                for cell in row_el.findall("main:c", NS):
                    ref = cell.attrib.get("r", "")
                    col = "".join(ch for ch in ref if ch.isalpha())
                    cell_type = cell.attrib.get("t")
                    v_el = cell.find("main:v", NS)
                    if cell_type == "s" and v_el is not None:
                        val = shared_strings[int(v_el.text or "0")]
                    elif cell_type == "inlineStr":
                        is_el = cell.find("main:is", NS)
                        val = "".join(x.text or "" for x in is_el.findall(".//main:t", NS)) if is_el is not None else ""
                    elif v_el is not None and v_el.text is not None:
                        val = v_el.text
                    else:
                        val = ""
                    row_dict[col] = val.strip()
                if any(row_dict.values()):
                    rows.append(row_dict)
            sheets[name] = rows
    return sheets


def split_ids(raw: str) -> list[str]:
    if not raw:
        return []
    return [item.strip() for item in re.split(r"[、,，;；\s]+", raw) if item.strip()]


def clean_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def extract_measure_points(full_text: str) -> list[str]:
    """
    Split full regulatory text into concise, actionable clauses while keeping
    original wording intact (never fabricating requirements).
    """
    if not full_text:
        return []
    # Split on Chinese numbered items like (一), (二) or sentence boundaries
    text = clean_whitespace(full_text)
    parts = re.split(r"(?=\([一二三四五六七八九十]+\)|（[一二三四五六七八九十]+）)", text)
    points: list[str] = []
    if len(parts) > 1:
        for p in parts:
            p = p.strip().rstrip("。.;；")
            if len(p) >= 8:
                points.append(p + ("。" if not p.endswith("。") else ""))
    else:
        for s in re.split(r"(?<=[。；;])|\.(?=\s|$)", text):
            s = s.strip()
            if len(s) >= 8:
                points.append(s)

    # Deduplicate and cap at 6 points per activity to keep prompts focused
    deduped: list[str] = []
    seen: set[str] = set()
    for pt in points:
        if pt not in seen:
            seen.add(pt)
            deduped.append(pt)
        if len(deduped) >= 6:
            break
    return deduped


def main() -> None:
    if not XLSX_PATH.exists():
        raise FileNotFoundError(f"Source workbook not found: {XLSX_PATH}")

    sheets = load_xlsx_sheets(XLSX_PATH)

    # 1. Merge multi-part evidence rows by evidence ID (column A), ordered by part index (column B)
    evidence_parts: dict[str, list[tuple[int, dict[str, str]]]] = defaultdict(list)
    for row in sheets["原文依据"][1:]:
        ev_id = row.get("A", "")
        if not ev_id:
            continue
        try:
            seq = int(float(row.get("B", "1") or "1"))
        except ValueError:
            seq = 1
        evidence_parts[ev_id].append((seq, row))

    evidence_map: dict[str, dict[str, str]] = {}
    for ev_id, parts in evidence_parts.items():
        parts.sort(key=lambda item: item[0])
        first = parts[0][1]
        merged_text = "".join(clean_whitespace(p[1].get("G", "")) for p in parts)
        evidence_map[ev_id] = {
            "sourceId": first.get("C", ""),
            "fileName": first.get("D", ""),
            "page": first.get("E", ""),
            "article": first.get("F", ""),
            "fullText": merged_text,
            "materialType": first.get("H", ""),
            "note": first.get("J", ""),
        }

    # 2. Extract risk category summary (R01..R36)
    risks = []
    for row in sheets["风险汇总"][1:]:
        risk_id = row.get("A", "")
        if not risk_id.startswith("R"):
            continue
        risks.append({
            "id": risk_id,
            "nature": row.get("B", ""),
            "name": row.get("C", ""),
            "aliases": [a for a in split_ids(row.get("D", "")) if a],
            "activityCount": int(float(row.get("F", "0") or "0")),
        })

    # 3. Extract activity hazard & regulatory measures entries (A0001..A0389+)
    entries = []
    for row in sheets["活动危害明细"][1:]:
        act_id = row.get("A", "")
        if not act_id.startswith("A"):
            continue
        ev_id = row.get("K", "")
        ev = evidence_map.get(ev_id, {})
        source_id = row.get("L", "") or ev.get("sourceId", "")
        full_text = ev.get("fullText") or clean_whitespace(row.get("O", ""))
        # Keep excerpt bounded for bundle size while preserving full measure text
        excerpt = full_text[:1200] + ("…" if len(full_text) > 1200 else "")
        entries.append({
            "id": act_id,
            "mineType": row.get("B", ""),
            "system": row.get("C", ""),
            "area": row.get("D", ""),
            "location": row.get("E", ""),
            "activity": row.get("F", ""),
            "hazard": row.get("G", ""),
            "violation": row.get("H", ""),
            "riskIds": split_ids(row.get("J", "")),
            "evidenceId": ev_id,
            "sourceId": source_id,
            "sourceName": SOURCE_SHORT_NAMES.get(source_id, ev.get("fileName", source_id)),
            "page": row.get("M", "") or ev.get("page", ""),
            "article": row.get("N", "") or ev.get("article", ""),
            "excerpt": excerpt,
            "measurePoints": extract_measure_points(full_text),
            "note": row.get("P", "") or ev.get("note", ""),
        })

    sources = [
        {"id": sid, "name": sname}
        for sid, sname in SOURCE_SHORT_NAMES.items()
    ]

    kb = {
        "meta": {
            "sourceFile": XLSX_PATH.name,
            "entryCount": len(entries),
            "riskCount": len(risks),
            "sources": sources,
        },
        "risks": risks,
        "entries": entries,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(kb, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB): {len(risks)} risks, {len(entries)} entries")


if __name__ == "__main__":
    main()
