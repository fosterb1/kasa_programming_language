# G2.1.2 — Portable clamp bounds validation (experimental)

Date: 2026-12-16
Status: **implemented in branch; local runtime verification required**.

## Problem

Existing `kasa_clamp(value, low, high)` does not reject `low > high`. The current Kasa source has no cross-runtime, language-level user exception statement. Changing the existing function's behavior before that contract is agreed would introduce compatibility and native/KBC1 parity risks.

## This slice (G2.1.2a)

Added the opt-in helper:

```kasa
dwumadie kasa_clamp_bounds_valid(low, high)
    sanma low <= high
awiei
```

For numeric `low` and `high`, it returns `nokware` when the interval is ordered and `atoro` for reversed bounds. Equality is valid. The helper **does not throw, sanitize input types, or automatically guard `kasa_clamp` calls**. It is an explicit validity predicate to use prior to invoking the old helper.

- Updated `stdlib/experimental/math.kasa` without changing earlier function implementations.
- Updated `stdlib/catalog.json` math declared exports and its SHA-256 pin. Expected canonical LF SHA-256: `360c4bc9751c92ba5458a8086b616252462e282eef87f8a1b78d648a3aee1c60`.
- Updated `scripts/link_kasa_stdlib.py` pinned Git blob identity: `0759d7435eb0d5ce7c569ffb4a85b5e6987cbcb4`.
- Added one shared conformance scenario with five boundary checks; fixture corpus now has **11 programs** and is used by existing Python, JavaScript and native/KBC1 drivers.
- No lexer, parser, stable import semantics, permissions, network, databases, payments or production releases altered.

## Free/local Windows verification

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g212-math-range-validation-20261216 --track origin/dev/g212-math-range-validation-20261216
$env:PYTHONPATH = (Resolve-Path .\src).Path
python scripts/validate_kasa_catalog.py
python -m pytest -q tests/test_stdlib_foundation.py tests/test_validate_kasa_catalog.py tests/test_link_kasa_stdlib.py tests/test_experimental_module_source.py
node --test tests/test_stdlib_foundation.cjs
```

If the branch already exists locally, use `git switch dev/g212-math-range-validation-20261216` and `git pull --ff-only` instead; **never overwrite local uncommitted changes**.

Optional native source + KBC1 check, only with the freshly built current binary:

```powershell
python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe
```

The expected focused runner count is **11 shared scenarios**. Report actual test numbers without aggregating overlapping cases. No assistant-side native, browser or Windows test pass is claimed.

## Remaining gates

1. Define consistent numeric-only validation and error classification for all runtimes.
2. Choose whether `kasa_clamp` itself will reject bad bounds, return a typed result or retain compatibility behind a new checked API.
3. Specify exact 64-bit overflow handling for `kasa_abs` and `kasa_sum`, and future arbitrary-precision KBC2 interoperation.
4. Run real browser/WebAssembly parity for relevant cases.
5. Merge this small experimental helper **only after the maintainer reports required local checks pass**.

## Maintainer-reported acceptance — 2026-12-16

Maintainer states **ALL PASSED** after being given the Windows catalog validator, Python pytest, Node 11-scenario shared suite, and optional native/KBC1 commands. Exact command-by-command logs were not pasted here, so the evidence is **maintainer-reported**; it is not independently reproduced on Windows in this session and is not a production/security certification.

Final branch review confirms the change is limited to the experimental bounds predicate, its declared catalog export and source pins, one additional shared conformance program, and documentation. GitHub's math source blob SHA matched the updated legacy linker pin. The existing `kasa_clamp` behavior is unchanged; no implicit validation is claimed. This isolated G2.1.2a slice is authorized for normal merge after PR review.
