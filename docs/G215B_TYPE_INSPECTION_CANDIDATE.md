# G2.1.5b — Provisional runtime type-inspection candidate

Date: 2026-12-16
Status: **Python + JavaScript implementation committed; unverified locally; NOT MERGE READY.**

## Goal and design

Add a small **candidate** unary built-in, `kasa_type_of(value)`, that returns a canonical text label without coercing its argument. The technical name is **provisional**, not an approved Twi term, not a reserved keyword and not part of a stable language standard. Naming must follow `docs/LANGUAGE_RESEARCH_POLICY.md`, including human linguistic review before stabilization.

Candidate labels:

| Value | Label |
|---|---|
| Exact integer | `integer` |
| Binary64 decimal | `decimal` |
| True/false | `boolean` |
| Text | `text` |
| List | `list` |
| Null (`hwee`) | `null` |
| User function | `function` |
| Built-in function | `builtin` |

Checks use concrete runtime types: Python exact `type(value)` distinguishes `bool` from `int`; JS distinguishes `bigint` from `FloatValue`. The built-in returns text and does not mutate its argument or recursively inspect list contents. It requires exactly one argument and reports `TypeError` on arity mismatch. A user-defined variable with the same name shadows the built-in following existing name resolution rules.

## Files on experimental branch

- `src/kasa/core.py`: adds provisional built-in in Python reference evaluator.
- `playground/kasa-runtime.js`: matches behavior in standalone JS evaluator.
- `tests/conformance_type_inspection_candidate.json`: four positive programs and two arity-error programs.
- `scripts/verify_g215b_type_inspection.py`: zero-install Python check.
- `tests/test_type_inspection_candidate.cjs`: Node built-in test runner.

**No native C++ built-in resolution, native/KBC1 compiler support, WASM/browser certification, stdlib pinned-source identity change, or actual release is included.** Because default native does not yet recognize `kasa_type_of`, this branch must **not be merged** as a claimed cross-runtime feature. Existing G2.1.5a diagnostic contract remains unchanged.

## Windows verification (no new installations)

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g215b-type-inspection-candidate-20261216 --track origin/dev/g215b-type-inspection-candidate-20261216
python scripts/verify_g215b_type_inspection.py
node --test tests/test_type_inspection_candidate.cjs
python scripts/verify_g214_stdlib_no_pytest.py
node --test tests/test_stdlib_foundation.cjs tests/test_stdlib_invalid_inputs.cjs
```

If already on this branch, use `git pull --ff-only`. Do not discard local changes. The type-inspection corpus has **six programs** (four successful and two expected-error scenarios). Retained standard-library corpus has sixteen positive programs and eight invalid-input scenarios.

## Critical remaining gates

1. Run the two candidate-specific tests and existing Python/JS regressions.
2. Define native `Value` semantics, compiler name resolution and KBC1 interaction without changing bytecode format accidentally. Add shared native source and bytecode conformance and run on **freshly built** executable.
3. Confirm function/built-in labels are useful and safely available without introspecting private implementation details.
4. Complete Twi naming review; only then consider stable API/keyword changes.
5. Independently run end-to-end browser/WASM and full pytest/CMake regressions before making release claims.

Do not merge until missing native parity and candidate naming/compatibility decisions are explicitly resolved. No cloud costs or service deployment.
