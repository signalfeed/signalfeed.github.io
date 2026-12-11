#!/usr/bin/env python3
"""Build the public pack catalog and the private PDF-record SQL.

The city catalog is safe to publish: it contains city names, states and a
"usable" flag only. The PDF records contain the sampled document links and
measurements; write that SQL outside the public repo and import it into D1.

Usage:
  python3 data-portal/scripts/build_paid_packs.py \
    --city-rows /tmp/sf-city-rows.json \
    --backlog-dir ~/Documents/ChatGPT/Make.Money/data/backlog-us \
    --catalog data/catalog.json \
    --sql /tmp/sf-pdf-records.sql
"""
from __future__ import annotations

import argparse
import collections
import glob
import json
import os
from pathlib import Path
from urllib.parse import urlparse

ASSET_ID = "title-ii-pdf-backlog-national"
SNAPSHOT = "2026-11-26"


def host(value: str) -> str:
    try:
        return (urlparse(value).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""


def sql_text(value):
    if value is None:
        return "NULL"
    # D1 rejects NUL bytes and the SQL files are easier to inspect when every
    # row is on one line. Normalize control characters before quoting.
    text = "".join(" " if ord(ch) < 32 and ch != "\t" else ch for ch in str(value))
    text = text.replace("'", "''")
    return "'" + text + "'"


def sql_int(value):
    if value is None or value == "":
        return "NULL"
    try:
        return str(int(value))
    except (TypeError, ValueError):
        return "NULL"


def bool_int(value):
    if value is None:
        return "NULL"
    return "1" if value else "0"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--city-rows", required=True, help="wrangler d1 execute --json output")
    parser.add_argument("--backlog-dir", default=os.path.expanduser(
        "~/Documents/ChatGPT/Make.Money/data/backlog-us"))
    parser.add_argument("--catalog", default="data/catalog.json")
    parser.add_argument("--sql", default="/tmp/sf-pdf-records.sql")
    args = parser.parse_args()

    city_payload = json.loads(Path(args.city_rows).read_text())
    rows = city_payload[0]["results"] if isinstance(city_payload, list) else city_payload["results"]
    if len(rows) != 657:
        raise SystemExit(f"expected 657 city rows, got {len(rows)}")

    by_host = collections.defaultdict(list)
    for row in rows:
        by_host[host(row["website_measured"])].append(row)

    matched = []
    unmatched = []
    for path in sorted(glob.glob(os.path.join(args.backlog_dir, "*.json"))):
        data = json.loads(Path(path).read_text())
        if not data.get("city"):
            continue
        candidates = by_host.get(host(data.get("start_url", "")), [])
        if len(candidates) != 1:
            candidates = [r for r in rows if r["city"].lower() == data["city"].lower()]
        if len(candidates) != 1:
            unmatched.append((path, data.get("city"), data.get("start_url")))
            continue
        matched.append((candidates[0], data))

    if unmatched:
        raise SystemExit(f"could not map {len(unmatched)} city files: {unmatched[:5]}")
    if len(matched) != 657:
        raise SystemExit(f"expected 657 matched files, got {len(matched)}")

    usable = [(row, data) for row, data in matched
              if row["main_issue_status"] != "insufficient sample"]
    pdf_rows = [
        (row, data, pdf)
        for row, data in usable
        for pdf in (data.get("pdfs") or [])
        if pdf.get("pages") is not None
    ]
    if len(usable) != 303:
        raise SystemExit(f"expected 303 usable city rows, got {len(usable)}")
    if len(pdf_rows) != 13721:
        raise SystemExit(f"expected 13,721 analyzed PDFs, got {len(pdf_rows)}")

    catalog = {
        "generated": "2026-12-11",
        "snapshot": SNAPSHOT,
        "recordCount": len(rows),
        "usableMeasurements": len(usable),
        "pdfCount": len(pdf_rows),
        "stateCount": len({row["state"] for row, _ in usable}),
        "cities": [
            {"city": row["city"], "state": row["state"],
             "usable": row["main_issue_status"] != "insufficient sample"}
            for row in sorted(rows, key=lambda r: (r["state"], r["city"]))
        ],
    }
    catalog_path = Path(args.catalog)
    catalog_path.parent.mkdir(parents=True, exist_ok=True)
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {catalog_path} ({len(catalog['cities'])} cities)")

    sql_path = Path(args.sql)
    sql_path.parent.mkdir(parents=True, exist_ok=True)
    with sql_path.open("w") as out:
        out.write(f"DELETE FROM pdf_records WHERE asset_id = '{ASSET_ID}';\n")
        for row, _, pdf in pdf_rows:
            verapdf = pdf.get("verapdf_ua1") or {}
            failed_rules = verapdf.get("failed_rules")
            values = [
                sql_text(ASSET_ID),
                sql_text(row["city"]),
                sql_text(row["state"]),
                sql_text(pdf.get("url")),
                sql_text(pdf.get("found_on")),
                sql_text(pdf.get("final_url")),
                sql_int(pdf.get("pages")),
                bool_int(pdf.get("tagged")),
                sql_text(pdf.get("lang")),
                sql_text(pdf.get("title")),
                sql_text(pdf.get("pdf_moddate")),
                bool_int(pdf.get("text_extractable")),
                bool_int(pdf.get("scanned")),
                sql_int(pdf.get("bytes")),
                bool_int(verapdf.get("compliant")),
                sql_int(verapdf.get("failed_checks")),
                sql_text(json.dumps(failed_rules, ensure_ascii=False) if failed_rules else None),
                sql_text(row.get("measured_on")),
            ]
            out.write(
                "INSERT INTO pdf_records "
                "(asset_id, city, state, url, found_on, final_url, pages, tagged, "
                "document_language, title, pdf_modified, text_extractable, scanned, bytes, "
                "verapdf_compliant, verapdf_failed_checks, verapdf_failed_rules, measured_on) "
                "VALUES (" + ", ".join(values) + ");\n"
            )
    print(f"wrote {sql_path} ({len(pdf_rows)} PDF rows, {sql_path.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
