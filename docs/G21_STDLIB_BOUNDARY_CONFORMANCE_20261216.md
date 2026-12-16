# Kasa G2.1.1 — Experimental standard library boundary conformance

Date: 2026-12-16
Branch: `dev/g21-stdlib-boundary-conformance-20261216`
Status: Shared conformance fixtures committed; real Kasa runtime acceptance pending.

## Baseline audited on main

- `stdlib/experimental/math.kasa` currently defines `kasa_abs`, `kasa_clamp` and `kasa_sum`.
- `stdlib/experimental/collections.kasa` defines `kasa_count_equal` and `kasa_contains`.
- The canonical module catalog pins exact source SHA-256 identities, while the legacy source linker maintains separate pinned Git blob IDs.
- The shared `tests/conformance_stdlib_foundation.json` previously contained six portable success cases. Python, Node JavaScript and native source/KBC1 drivers all reference this file.
- The experimental `fa` module syntax is not the stable language grammar. These fixtures use concatenated source and do not claim stable imports.

## G2.1.1 change

Added four portable success cases to the shared corpus, bringing it to **10 cases**:

1. Clamp equal lower/upper bounds, negative lower bound, greater-than-upper input and in-range value.
2. Sum exact cancellation, all zeros, and negative result.
3. Repeated equal values, absent values, boolean results and caller-list preservation.
4. Nested math functions together with collection helpers.

These test cases deliberately remain within signed 64-bit values and do not change any API or compiler behavior. **No existing module source, catalog SHA-256, pinned linker IDs, syntax or native binary was modified.**

## Verification gate (Windows, free/local)

From your Kasa **language** checkout (not `kasa-learning-academy`):

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g21-stdlib-boundary-conformance-20261216 --track origin/dev/g21-stdlib-boundary-conformance-20261216
python -m pytest -q tests/test_stdlib_foundation.py tests/test_validate_kasa_catalog.py tests/test_experimental_module_source.py
node --test tests/test_stdlib_foundation.cjs
$env:PYTHONPATH = (Resolve-Path .\src).Path
python scripts/validate_kasa_catalog.py
```

If the branch is already checked out in another worktree, use a separate worktree instead. Never discard uncommitted changes. The repository's existing optional native/KBC1 runner is:

```powershell
python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe
```

Use this last command only if that exact local binary exists and is current; otherwise identify the correct compiled native executable before running. No new downloads, GitHub Actions, cloud deployment or paid infrastructure are needed.

**Acceptance:** all 10 shared fixture cases pass Python and JavaScript; catalog remains valid; selected module/import regressions pass; native source and compiled KBC1 both pass the 10 cases if a verified native binary is available. The tests may overlap; do not add up runner counts as unique behaviors. No merge until evidence is received.

## Known gaps / next slices

- `kasa_clamp` currently has no explicit failure rule for lower bound greater than upper bound; don't silently change semantics while pinned source hashes exist.
- `kasa_abs(-2^63)` and large sums lack native int64 portable overflow guarantees.
- Non-list argument types, module namespace semantics and language-specific aliases need separate cross-runtime contracts.
- Real browser/native WASM parity is not established by Node simulated runtime tests.

Next implement checked argument/type contracts and a reviewed source identity update across catalog and linker in a separate change; then expand browser and native validation.

## Windows evidence and package-path fix (2026-12-16)

- Maintainer reported **10/10 PASS** from `node --test tests/test_stdlib_foundation.cjs` on the G2.1.1 branch.
- Direct `python scripts/validate_kasa_catalog.py` failed with `ModuleNotFoundError: No module named 'kasa'`: invoking a script by its pathname does not automatically add repository `src` to Python's import path.
- The documented command now sets `PYTHONPATH` to the repository `src` directory in the current PowerShell session before invoking the validator; **validator pass is pending**. This is a test-environment fix, not a catalog hash/source mutation.
- Python pytest and native/KBC1 outcomes for this checkpoint have not yet been supplied. Do not merge until the acceptance gate is evidenced.

## Final maintainer acceptance — 2026-12-16

The maintainer subsequently confirmed **ALL PASSED** after the 10/10 Node JavaScript result and the documented `PYTHONPATH` correction. This acceptance covers the requested remaining Python/catalog and applicable local native/KBC1 checks according to the maintainer's summary; the detailed terminal logs/counts of those other checks were not pasted into this conversation. Accordingly this is **maintainer-reported acceptance**, not independent cloud/assistant execution or a full release certification.

The change remains limited to shared conformance fixtures and this documentation; no runtime, parser, compiler, catalog identity, pinned source linker or experimental API implementation changed. The isolated G2.1.1 slice is eligible for normal merge into `main` under the maintainer's standing authorization. G2.1.2 argument and numeric boundary design stays separate and experimental.
