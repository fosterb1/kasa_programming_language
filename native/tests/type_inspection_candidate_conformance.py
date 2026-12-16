#!/usr/bin/env python3
"""Experimental G2.1.5b candidate native source + KBC1 type inspection checks.

Usage: python native/tests/type_inspection_candidate_conformance.py PATH_TO_FRESH_KASA_NATIVE
Requires a binary freshly rebuilt from the branch after the VM builtin change.
"""
from __future__ import annotations

import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]


def run(executable: Path, *args: str):
    return subprocess.run([str(executable), *args], capture_output=True, timeout=12, check=False)


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: type_inspection_candidate_conformance.py PATH_TO_KASA_NATIVE", file=sys.stderr)
        return 2
    binary = Path(sys.argv[1]).resolve()
    if not binary.is_file():
        print("FAIL: Native executable not found:", binary, file=sys.stderr)
        return 2
    corpus = json.loads((ROOT / "tests/conformance_type_inspection_candidate.json").read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(prefix="kasa-type-inspection-") as tmp:
        for case in corpus["cases"]:
            program = Path(tmp) / (case["name"] + ".kasa")
            bytecode = Path(tmp) / (case["name"] + ".kbc")
            program.write_text(case["source"] + "\n", encoding="utf-8")
            checks = [
                ("source", ("run", str(program))),
                ("compile", ("compile", str(program), "-o", str(bytecode))),
                ("bytecode-check", ("check-bytecode", str(bytecode))),
                ("bytecode-run", ("run-bytecode", str(bytecode))),
            ]
            for label, args in checks:
                result = run(binary, *args)
                actual = result.stdout.decode("utf-8", errors="replace")
                if result.returncode or (label in ("source", "bytecode-run") and actual != case["expected_stdout"]):
                    print(f"FAIL: {case['name']} {label}: code={result.returncode}, stdout={actual!r}, stderr={result.stderr[-400:]!r}", file=sys.stderr)
                    return 1
            print("PASS: native source + KBC1", case["name"])
        for case in corpus["errors"]:
            program = Path(tmp) / (case["name"] + ".kasa")
            program.write_text(case["source"] + "\n", encoding="utf-8")
            result = run(binary, "run", str(program))
            err = result.stderr.decode("utf-8", errors="replace")
            if result.returncode == 0 or not re.search(r":\d+:\d+: " + re.escape(case["error_category"]) + ":", err) or result.stdout:
                print(f"FAIL: {case['name']}: code={result.returncode}, stdout={result.stdout!r}, stderr={err[-400:]!r}", file=sys.stderr)
                return 1
            print("PASS: native expected error", case["name"])
    print(f"PASS: {len(corpus['cases'])} native source+KBC1 programs and {len(corpus['errors'])} native errors")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
