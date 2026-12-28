#!/usr/bin/env python3
"""Convert a TutorQuest spreadsheet CSV template into a validated Curriculum Pack JSON.

Usage:
  python3 scripts/csv_to_pack.py templates/pack-template.csv --id my-pack --title "My Course" --out packs/my-pack/pack.json
"""
import argparse
import csv
import json
import os
import sys

def convert_csv(csv_path, pack_id, title, subject="english", target_lang="en-US", support_lang="vi-VN"):
    units_map = {}
    errors = []

    with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for line_no, row in enumerate(reader, start=2):
            row_type = (row.get("row_type") or "").strip().lower()
            if not row_type:
                continue
            unit_id = (row.get("unit_id") or "").strip()
            unit_title = (row.get("unit_title") or unit_id).strip()
            item_id = (row.get("item_id") or f"{unit_id}_{row_type}_{line_no}").strip()
            group_or_type = (row.get("group_or_type") or "").strip()
            prompt_or_word = (row.get("prompt_or_word") or "").strip()
            meaning_or_choices = (row.get("meaning_or_choices") or "").strip()
            answer = (row.get("answer") or "").strip()
            example = (row.get("example_or_explanation") or "").strip()
            try:
                points = float(row.get("points") or 1)
            except ValueError:
                points = 1

            if not unit_id:
                errors.append(f"Line {line_no}: missing unit_id")
                continue

            if unit_id not in units_map:
                units_map[unit_id] = {
                    "id": unit_id,
                    "title": unit_title,
                    "shortTitle": unit_id.upper(),
                    "icon": "book",
                    "vocab": [],
                    "grammar": [],
                    "phonics": [],
                    "questions": [],
                    "speakingPrompts": []
                }
            u = units_map[unit_id]

            if row_type == "vocab":
                if not prompt_or_word or not meaning_or_choices:
                    errors.append(f"Line {line_no}: vocab requires prompt_or_word and meaning_or_choices")
                    continue
                u["vocab"].append({
                    "id": item_id,
                    "word": prompt_or_word,
                    "meaning": meaning_or_choices,
                    "group": group_or_type or "Core",
                    "example": example,
                    "icon": "book"
                })
            elif row_type == "grammar":
                u["grammar"].append({
                    "title": group_or_type or "Grammar",
                    "pattern": prompt_or_word,
                    "vi": meaning_or_choices,
                    "example": example
                })
            elif row_type == "phonics":
                pair = [p.strip() for p in group_or_type.split("|") if p.strip()]
                words = [w.strip() for w in prompt_or_word.split("|") if w.strip()]
                sounds = [s.strip() for s in meaning_or_choices.split("|") if s.strip()]
                if len(pair) != 2 or len(words) != len(sounds):
                    errors.append(f"Line {line_no}: phonics needs 2 sounds in group_or_type (a|b) and matching counts")
                    continue
                u["phonics"].append({
                    "id": item_id,
                    "pair": pair,
                    "items": [{"word": w, "sound": s} for w, s in zip(words, sounds)]
                })
            elif row_type == "question":
                qtype = group_or_type.lower()
                if qtype not in {"mcq", "fill_blank", "match", "order", "category_sort", "read_aloud"}:
                    errors.append(f"Line {line_no}: unsupported question type '{qtype}'")
                    continue
                q = {
                    "id": item_id,
                    "type": qtype,
                    "prompt": prompt_or_word,
                    "explain": example,
                    "points": points
                }
                if qtype == "mcq":
                    q["choices"] = [c.strip() for c in meaning_or_choices.split("|") if c.strip()]
                    q["answer"] = answer
                    if answer not in q["choices"]:
                        errors.append(f"Line {line_no}: mcq answer '{answer}' is not in choices")
                elif qtype == "fill_blank":
                    q["accepted"] = [a.strip() for a in answer.split("|") if a.strip()]
                    q["answer"] = q["accepted"][0] if q["accepted"] else ""
                    if meaning_or_choices:
                        q["hint"] = meaning_or_choices
                elif qtype == "order":
                    q["tokens"] = [t.strip() for t in meaning_or_choices.split("/") if t.strip()]
                    q["answer"] = answer
                elif qtype == "match":
                    pairs = []
                    for part in answer.split("|"):
                        if ":" in part:
                            left, right = part.split(":", 1)
                            pairs.append({"left": left.strip(), "right": right.strip()})
                    q["pairs"] = pairs
                elif qtype == "category_sort":
                    cats = [c.strip() for c in meaning_or_choices.split("|") if c.strip()]
                    items = []
                    for part in answer.split("|"):
                        if ":" in part:
                            text, cat = part.split(":", 1)
                            items.append({"text": text.strip(), "category": cat.strip()})
                    q["categories"] = cats
                    q["items"] = items
                elif qtype == "read_aloud":
                    q["target"] = answer or prompt_or_word
                    q["answer"] = q["target"]
                u["questions"].append(q)
            else:
                errors.append(f"Line {line_no}: unknown row_type '{row_type}'")

    pack = {
        "manifest": {
            "id": pack_id,
            "title": title,
            "subtitle": "Imported from CSV",
            "subject": subject,
            "language": {"target": target_lang, "support": support_lang},
            "modules": ["flashcards", "games", "speaking", "assignments"],
            "themeColor": "#2563EB",
            "version": "1.0.0",
            "licenseNotice": "Custom teacher-authored content."
        },
        "units": list(units_map.values()),
        "reviews": []
    }
    return pack, errors

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path")
    parser.add_argument("--id", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--subject", default="english")
    args = parser.parse_args()

    pack, errors = convert_csv(args.csv_path, args.id, args.title, args.subject)
    if errors:
        print("Validation errors:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, indent=2)
    print(f"Wrote {args.out} with {len(pack['units'])} unit(s).")

if __name__ == "__main__":
    main()
