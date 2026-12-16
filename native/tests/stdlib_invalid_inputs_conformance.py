#!/usr/bin/env python3
"""Optional G2.1.5 error-category check using an existing native Kasa binary.

Usage: python native/tests/stdlib_invalid_inputs_conformance.py PATH_TO_KASA_NATIVE
Does not claim the binary was freshly built from this checkout.
"""
from __future__ import annotations

import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: stdlib_invalid_inputs_conformance.py PATH_TO_KASA_NATIVE", file=sys.stderr)
        return 2
    binary = Path(sys.argv[1]).resolve()
    if not binary.is_file():
        print("Native executable not found:", binary, file=sys.stderr)
        return 2
    corpus = json.loads((ROOT / "tests/conformance_stdlib_invalid_inputs.json").read_text(encoding="utf-8"))
    library = "\n".join((ROOT / rel).read_text(encoding="utf-8") for rel in corpus["libraries"])
    with tempfile.TemporaryDirectory(prefix="kasa-g215-negative-") as tmp:
        for case in corpus["cases"]:
            source = Path(tmp) / (case["name"] + ".kasa")
            source.write_text(library + "\n" + case["source"] + "\n", encoding="utf-8")
            result = subprocess.run([str(binary), "run", str(source)], capture_output=True, timeout=12, check=False)
            stderr = result.stderr.decode("utf-8", errors="replace")
            pattern = r":\d+:\d+: " + re.escape(case["error_category"]) + r":"
            if result.returncode == 0 or not re.search(pattern, stderr) or result.stdout:
                print(f"FAIL: {case['name']}: exit={result.returncode}, stderr={stderr[-300:]!r}, stdout={result.stdout!r}", file=sys.stderr)
                return 1
            print(f"PASS: native {case['name']} ({case['error_category']})")
    print(f"PASS: {len(corpus['cases'])}/{len(corpus['cases'])} native negative-input error-category cases")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
