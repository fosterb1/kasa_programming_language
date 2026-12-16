# G2.1.5a — Invalid-argument diagnostic contract (experimental)

Date: 2026-12-16
Status: **Implementation committed; local runtime results pending.**

## Finding

Kasa's Python and JavaScript interpreter implementations already classify invalid arithmetic types as `TypeError`, and the native runtime has an existing error-category diagnostics protocol. The math helpers currently rely on these runtime checks; there is **no approved Kasa-language type-inspection built-in**, nor a general `raise`/exception construct in source-level Kasa.

Pretending to implement a source-level numeric type predicate without a cross-runtime type facility would be misleading. G2.1.5 is therefore split:

- **G2.1.5a (this slice):** independently verify the existing runtime diagnostic categories for invalid inputs to checked summation and helper predicates.
- **G2.1.5b (not implemented):** design/review a first-class type-checking facility and explicit checked API errors, considering Twi naming, bytecode semantics and cross-runtime support.

## Files added

- `tests/conformance_stdlib_invalid_inputs.json` defines eight invalid-input programs expecting `TypeError`.
- `scripts/verify_g215_invalid_inputs.py` runs the eight Kasa programs with the reference Python interpreter and checks that errors have the correct category and no partial output. It needs no pytest or new packages.
- `tests/test_stdlib_invalid_inputs.cjs` tests identical programs in the JavaScript runtime with Node's built-in test runner.
- `native/tests/stdlib_invalid_inputs_conformance.py` optionally tests the same cases using the existing native executable; it checks failed exit, diagnostic category and absence of stdout.

Test cases: integer/boolean/text passed instead of a list, a list containing text/boolean/nested-list elements, text passed to `kasa_add_int64_safe`, and text passed to `kasa_clamp_bounds_valid`.

**What this does not do:** change library function implementations, validate all possible argument types, add language syntax, certify native binary freshness, or standardize full error messages. It verifies a candidate `TypeError` **category**, not the exact diagnostic string.

## Free Windows local test gate

From your Kasa language checkout:

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g215-invalid-input-diagnostics-20261216 --track origin/dev/g215-invalid-input-diagnostics-20261216

python scripts/verify_g215_invalid_inputs.py
node --test tests/test_stdlib_invalid_inputs.cjs
python native/tests/stdlib_invalid_inputs_conformance.py build/kasa-local/Release/kasa-native.exe
```

If this branch already exists locally, switch to it and `git pull --ff-only` instead. Preserve any uncommitted changes.

Expected: **8/8 Python**, **8/8 JavaScript**, and **8/8 native** error-category scenarios. The native check only uses your current executable; it does not rebuild it. If it fails, record the exact discrepancy for a native diagnostic fix before merging rather than weakening the fixture.

Also run retained positive tests (16-case baseline, no pytest needed):

```powershell
python scripts/verify_g214_stdlib_no_pytest.py
node --test tests/test_stdlib_foundation.cjs
python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe
```

## Acceptance and next step

Merge only after maintainer-reported negative-input and positive-baseline checks pass, with any native limitations recorded. Then design G2.1.5b by specifying a minimal, stable type-introspection behavior, which distinguishes integer, decimal, Boolean, text, list, and null without coercion. A future checked API should return explicit, structured failure results, not just rely on accidental arithmetic exceptions.

No dependencies, cloud infrastructure, paid CI, release/publishing or production deployment are introduced.

## Maintainer-reported acceptance — 2026-12-16

The maintainer confirmed **ALL PASSED** after receiving the three 8-case negative-input runner commands and three 16-case positive-regression runner commands. Per-command terminal logs were not supplied for this checkpoint; these are maintainer-reported local results, not assistant-executed verification. The native runners use an existing binary, with its build freshness unverified. The Python verification is intentionally no-pytest; the full pytest suite and fresh CMake build remain separate release gates.

GitHub branch comparison shows **five added files only**, zero commits behind main, and no changes to interpreter, native compiler, source library, pinned catalog or source linker. The eight cases assert a candidate **TypeError category** with no partial output rather than new language syntax or type predicates. This narrow G2.1.5a diagnostics-only slice is eligible for a normal merge under the standing per-phase authorization. G2.1.5b runtime/type-inspection design remains unimplemented.
