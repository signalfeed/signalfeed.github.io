#!/usr/bin/env python3
"""Create a local D1 seed file from the private national XLSX workbook.

The workbook and generated SQL stay outside version control. Run:
  python3 scripts/workbook_to_sql.py --workbook /path/to/workbook.xlsx --output /tmp/signalfeed-title-ii-seed.sql
"""

import argparse
import zipfile
import xml.etree.ElementTree as ET
from pathlib import PurePosixPath

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "pkg": "http://schemas.openxmlformats.org/package/2006/relationships",
}
HEADERS = [
    "City", "State", "Population", "Compliance date", "Days to compliance date",
    "Website measured", "Main issue / status", "PDF links found", "PDFs analyzed",
    "PDFs estimated (total)", "% tagged", "% with document language",
    "% scanned (image-only)", "% modified 2024 or later", "veraPDF tested",
    "veraPDF passed", "Est. pages failing basic checks", "Rough market size low ($)",
    "Rough market size high ($)", "Measured on",
]
ASSET_ID = "title-ii-pdf-backlog-national"
COLUMNS = [
    "city", "state", "population", "compliance_date", "days_to_compliance_date",
    "website_measured", "main_issue_status", "pdf_links_found", "pdfs_analyzed",
    "pdfs_estimated_total", "tagged_share", "document_language_share", "scanned_share",
    "modified_2024_or_later_share", "verapdf_tested", "verapdf_passed",
    "estimated_pages_failing_basic_checks", "rough_market_size_low_usd",
    "rough_market_size_high_usd", "measured_on",
]


def column_index(cell_ref):
    letters = "".join(char for char in cell_ref if char.isalpha())
    number = 0
    for char in letters.upper():
        number = number * 26 + ord(char) - 64
    return number - 1


def strings_from_shared_table(book):
    try:
        root = ET.fromstring(book.read("xl/sharedStrings.xml"))
    except KeyError:
        return []
    return ["".join(text.text or "" for text in item.findall(".//m:t", NS)) for item in root.findall("m:si", NS)]


def sheet_path(book):
    workbook = ET.fromstring(book.read("xl/workbook.xml"))
    rels = ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
    targets = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels.findall("pkg:Relationship", NS)}
    for sheet in workbook.findall("m:sheets/m:sheet", NS):
        if sheet.attrib["name"] != "Cities":
            continue
        target = targets[sheet.attrib["{" + NS["r"] + "}id"]]
        return str(PurePosixPath("xl") / target.lstrip("/")) if not target.startswith("/") else target.lstrip("/")
    raise ValueError("Workbook does not contain the expected Cities sheet")


def cell_value(cell, shared_strings):
    kind = cell.attrib.get("t")
    if kind == "inlineStr":
        return "".join(text.text or "" for text in cell.findall(".//m:t", NS))
    value = cell.find("m:v", NS)
    if value is None or value.text is None:
        return None
    raw = value.text
    if kind == "s":
        return shared_strings[int(raw)]
    if kind == "b":
        return int(raw)
    if kind == "str":
        return raw
    try:
        numeric = float(raw)
        return int(numeric) if numeric.is_integer() else numeric
    except ValueError:
        return raw


def read_rows(path):
    with zipfile.ZipFile(path) as book:
        strings = strings_from_shared_table(book)
        root = ET.fromstring(book.read(sheet_path(book)))
        rows = root.findall("m:sheetData/m:row", NS)
        parsed = []
        for row in rows:
            values = [None] * len(HEADERS)
            for cell in row.findall("m:c", NS):
                index = column_index(cell.attrib["r"])
                if index < len(values):
                    values[index] = cell_value(cell, strings)
            parsed.append(values)
        if not parsed or parsed[0] != HEADERS:
            raise ValueError("Workbook columns do not match the expected 20-field schema")
        return parsed[1:]


def sql_value(value):
    if value is None or value == "":
        return "NULL"
    if isinstance(value, str):
        return "'" + value.replace("'", "''") + "'"
    return str(value)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workbook", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    rows = read_rows(args.workbook)
    if len(rows) != 657:
        raise ValueError(f"Expected 657 target-city rows, found {len(rows)}")
    city_rows = [dict(zip(COLUMNS, row)) for row in rows]
    keys = [(row["city"], row["state"]) for row in city_rows]
    if len(set(keys)) != len(keys) or any(not city or not state for city, state in keys):
        raise ValueError("City/state identifiers are missing or duplicated")
    with open(args.output, "w", encoding="utf-8", newline="") as output:
        output.write("BEGIN TRANSACTION;\n")
        for row in city_rows:
            values = ", ".join(sql_value(row[column]) for column in COLUMNS)
            output.write(f"INSERT OR REPLACE INTO city_index (asset_id, {', '.join(COLUMNS)}) VALUES ({sql_value(ASSET_ID)}, {values});\n")
        output.write("COMMIT;\n")
    usable = sum(isinstance(row["pdfs_analyzed"], (int, float)) and row["pdfs_analyzed"] >= 20 for row in city_rows)
    print(f"Prepared {len(city_rows)} rows ({usable} with at least 20 analyzed PDFs) in the private seed file.")


if __name__ == "__main__":
    main()
