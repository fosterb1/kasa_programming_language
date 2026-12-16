# G2.1.6 — Type-validated signed-int64 summation (experimental)

Date: 2026-12-16
Status: **Implemented on development branch; tests pending; do not merge.**

## Change and invariant

Add `kasa_sum_int64_validated(values)` to the experimental math source. Unlike legacy `kasa_sum_int64_checked` (unchanged), the new helper inspects the input type before calling `tentɛn`, then checks every element is a Kasa `integer` and within the signed-int64 bounds before checking each intermediate addition.

Returns `[nokware, total]` on success, otherwise `[atoro, 0]` on invalid list type, invalid element type, out-of-range integer in runtimes able to represent it, or intermediate signed-64 overflow. Zero on failure is **not** a partial result. No string/Boolean/decimal coercion. The guard does not mutate the list. The new helper depends on the **experimental** `kasa_type_of` introduced in G2.1.5b, not an approved Twi keyword.

**Important:** The default native runtime cannot parse/represent integer literals outside signed 64-bit range. The out-of-range guard is principally relevant to Python/JS and opt-in big-int native mode. Native KBC1 parity cases use representable values. This change does not alter arbitrary-precision arithmetic semantics or create a new exception system.

## Pinned source identities

- Math source canonical LF Git blob SHA-1: `7659b5be9bc626912d9bb752f9e422a86a8cbda2` (integrity pin, not authentication).
- Math source SHA-256: `842281f76dfd86fb82a2e5b9a9ee1b65164e0243729644012e198748d7431d83`.
- `stdlib/catalog.json` exports the new helper; `scripts/link_kasa_stdlib.py` matches its new Git blob pin. Collections remains unchanged.

## Conformance

Shared `tests/conformance_stdlib_foundation.json` now contains **20 scenarios**, including four new G2.1.6 scenarios: valid and empty sums; non-list input; wrong element types (text, Boolean, decimal and nested list); intermediate overflow and valid edge ordering. Earlier 16 cases remain.

### No-install Windows checks (from new branch)

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch --track origin/dev/g216-validated-int64-sum-20261216
python scripts/verify_g214_stdlib_no_pytest.py
node --test tests/test_stdlib_foundation.cjs tests/test_stdlib_invalid_inputs.cjs
python scripts/verify_g215b_type_inspection.py
node --test tests/test_type_inspection_candidate.cjs
```

If the branch exists locally, use `git switch dev/g216-validated-int64-sum-20261216` and `git pull --ff-only`. Do not lose uncommitted work.

### Native Linux test (fresh G2.1.5b-enabled executable)

In your existing Cloud Shell `/tmp/kasa-g215b/source` checkout (which may be temporary):

```bash
cd /tmp/kasa-g215b/source
git fetch origin
git switch --track origin/dev/g216-validated-int64-sum-20261216
cmake -S native -B /tmp/kasa-g216-build -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/kasa-g216-build --target kasa-native --parallel 2
python3 native/tests/stdlib_foundation_conformance.py /tmp/kasa-g216-build/kasa-native
python3 native/tests/type_inspection_candidate_conformance.py /tmp/kasa-g216-build/kasa-native
```

Expected for the stdlib check: **20/20 native source and KBC1 programs**. The native type-inspection check targets four KBC1/source programs and two arity errors. Never substitute the stale Windows native executable, which does not contain G2.1.5b. Cloud Shell home was full; work under `/tmp` and do not provision paid cloud resources.

## Release and merge gate

This experimental branch has **not** been executed or certified by the assistant. Wait for maintainer's Python, JS and **fresh Linux native/KBC1** results and compare the branch diff before any controlled merge. Open questions: formal Twi name review, all-platform regression, Windows native toolchain, WASM/browser integration, full pytest. No CI, dependency changes or paid services.

## Maintainer-reported acceptance — 2026-12-16

After the earlier Cloud Shell transcript showed a successful GNU C++ build but only **16/16** legacy tests (older checkout), the maintainer was instructed to verify the G2.1.6 branch and rerun the expanded **20/20** source+KBC1 corpus. The maintainer subsequently replied **"ALL PASSED"**. This is maintainer-reported acceptance of the requested verification, **not** independently inspected 20/20 terminal output. The earlier 16/16 output must not be represented as evidence of the new cases passing.

GitHub final review confirms this branch is **six commits ahead, zero behind main**, with only the intended six files; `math.kasa` Git blob `7659b5be9bc626912d9bb752f9e422a86a8cbda2` matches `scripts/link_kasa_stdlib.py` and `stdlib/catalog.json` exposes `kasa_sum_int64_validated` and the reviewed SHA-256 identity. Shared corpus has twenty programs. Source-level input-type validation depends on the experimental `kasa_type_of` runtime builtin merged in G2.1.5b.

Under the established controlled-merge process, maintainer acceptance permits a **normal merge commit** of this experimental stdlib addition. No claim of full pytest, Windows rebuilt-native, complete browser/WASM testing, production security review, or stable Twi naming.
