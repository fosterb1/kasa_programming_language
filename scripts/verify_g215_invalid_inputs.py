#!/usr/bin/env python3
"""Dependency-free negative-input checks for G2.1.5 Kasa math libraries.

Run from any working directory: python scripts/verify_g215_invalid_inputs.py
Only executes committed local Kasa source. Does not install packages or write files.
"""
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
    corpus = json.loads((ROOT / "tests" / "conformance_stdlib_invalid_inputs.json").read_text(encoding="utf-8"))
    source = "\n".join((ROOT / item).read_text(encoding="utf-8") for item in corpus["libraries"])
    for test in corpus["cases"]:
        output = io.StringIO()
        try:
            Interpreter(stdout=output).run(parse(source + "\n" + test["source"] + "\n"))
        except KasaError as err:
            if err.category != test["error_category"]:
                print(f"FAIL {test['name']}: expected {test['error_category']}, got {err.category}", file=sys.stderr)
                return 1
            if output.getvalue() != "":
                print(f"FAIL {test['name']}: unexpected partial output", file=sys.stderr)
                return 1
        except Exception as err:
            print(f"FAIL {test['name']}: unexpected host {type(err).__name__}: {err}", file=sys.stderr)
            return 1
        else:
            print(f"FAIL {test['name']}: invalid input was accepted", file=sys.stderr)
            return 1
        print(f"PASS {test['name']} ({test['error_category']})")
    print(f"PASS: {len(corpus['cases'])}/{len(corpus['cases'])} Python negative-input diagnostic cases")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
