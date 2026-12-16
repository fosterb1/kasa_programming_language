#!/usr/bin/env python3
"""Dependency-free local G2.1.4 Python stdlib and catalog checks.

Run: python scripts/verify_g214_stdlib_no_pytest.py
No package installs, writes, network calls, or native compilation.
This is a focused supplementary check, NOT a replacement for the full pytest suite.
"""
from __future__ import annotations

import io
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from kasa import Interpreter, parse  # noqa: E402
from validate_kasa_catalog import load_catalog  # noqa: E402


def main() -> int:
    modules = load_catalog()
    assert {item["id"] for item in modules} == {"math", "collections"}, "Unexpected catalog modules"
    print("PASS: pinned standard-library catalog")

    data = json.loads((ROOT / "tests" / "conformance_stdlib_foundation.json").read_text(encoding="utf-8"))
    sources = "\n".join((ROOT / rel).read_text(encoding="utf-8") for rel in data["libraries"])
    cases = data["cases"]
    assert len(cases) >= 16, f"Expected at least 16 baseline scenarios, got {len(cases)}"
    for case in cases:
        output = io.StringIO()
        Interpreter(stdout=output).run(parse(sources + "\n" + case["source"] + "\n"))
        actual = output.getvalue()
        if actual != case["expected_stdout"]:
            print(f"FAIL: {case['name']} output mismatch", file=sys.stderr)
            return 1
        print(f"PASS: {case['name']}")
    print(f"PASS: {len(cases)}/{len(cases)} Python stdlib conformance scenarios")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"FAIL: {type(exc).__name__}: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
