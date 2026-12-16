#!/usr/bin/env python3
"""Dependency-free reference check for G2.1.5b provisional kasa_type_of."""
from __future__ import annotations

import io
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from kasa import Interpreter, parse  # noqa: E402
from kasa.core import KasaError  # noqa: E402


def main() -> int:
    corpus = json.loads((ROOT / "tests" / "conformance_type_inspection_candidate.json").read_text(encoding="utf-8"))
    for case in corpus["cases"]:
        out = io.StringIO()
        Interpreter(stdout=out).run(parse(case["source"]))
        if out.getvalue() != case["expected_stdout"]:
            print("FAIL:", case["name"], repr(out.getvalue()), file=sys.stderr)
            return 1
        print("PASS:", case["name"])
    for case in corpus["errors"]:
        try:
            Interpreter(stdout=io.StringIO()).run(parse(case["source"]))
        except KasaError as error:
            if error.category != case["error_category"]:
                print("FAIL:", case["name"], error.category, file=sys.stderr)
                return 1
        else:
            print("FAIL: no error for", case["name"], file=sys.stderr)
            return 1
        print("PASS:", case["name"])
    print(f"PASS: {len(corpus['cases']) + len(corpus['errors'])} Python provisional type-inspection cases")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
