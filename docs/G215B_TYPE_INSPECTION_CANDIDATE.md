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

## Implementation update and maintainer verification — 2026-12-16

The maintainer reports **ALL PASSED** for the requested Python/JavaScript candidate checks and retained no-install/Node regression checks. Detailed counts/logs were not pasted, so this is maintainer-reported acceptance, not assistant-side execution.

Native implementation was subsequently added in `native/src/vm.cpp`:
- The native VM installs `kasa_type_of` alongside existing built-ins.
- It returns the same eight candidate labels for null, integer (including opt-in native big-integer representation), decimal, Boolean, text, list, function and builtin.
- It uses the existing unary builtin arity check and value/bytecode execution machinery; no KBC1 wire-format mutation was made.
- `native/tests/type_inspection_candidate_conformance.py` checks four source and KBC1 round-trip programs plus two expected native `TypeError` cases. **These native checks have NOT been executed and passed yet.**

Because Windows PowerShell previously reported `cmake` unavailable, a previously compiled native executable **cannot** verify this new runtime built-in. Unlike previous stdlib-only changes, the native VM source itself changed, so running the old `kasa-native.exe` would yield an outdated or misleading result.

### Native gate (requires an already available compiler/build environment)

```powershell
cd C:\Users\User\kasa_programming_language
git pull --ff-only
cmake -S native -B build/kasa-local -DCMAKE_BUILD_TYPE=Release
cmake --build build/kasa-local --config Release --parallel 2
python native/tests/type_inspection_candidate_conformance.py build/kasa-local/Release/kasa-native.exe
```

Only use these commands in an environment where CMake and a suitable C++20 toolchain are already available. Otherwise record the gate as **BLOCKED: no native build toolchain**, not passing. Do not install tools or trigger billable infrastructure without explicit instruction.

**Merge remains blocked** pending verified native build and native/KBC1 fixture execution, and a deliberate decision on the provisional built-in name under the language-research policy. No CI, browser or production claims.

## Fresh Linux C++20 and KBC1 verification — maintainer terminal output, 2026-12-16

Environment: Google Cloud Shell, temporary checkout `/tmp/kasa-g215b/source`, branch `dev/g215b-type-inspection-candidate-20261216`; GNU C++ compiler **13.3.0**, Release build output in `/tmp/kasa-g215b/build/kasa-native`. Maintainer pasted complete compilation and conformance-run output.

- `cmake -S native -B /tmp/kasa-g215b/build -DCMAKE_BUILD_TYPE=Release` — **PASS** configuration/generation.
- `cmake --build /tmp/kasa-g215b/build --target kasa-native --parallel 2` — **PASS**, linked `kasa-native` (100%). Two nonfatal `-Wunused-parameter` warnings in `native/src/bytecode.cpp` for `version` in `writeValue` and `readValue`.
- `python3 native/tests/type_inspection_candidate_conformance.py /tmp/kasa-g215b/build/kasa-native` — **PASS**: four native source/KBC1 programs (`primitive_types_distinct`, `nested_and_function_types`, `shadowed_candidate_builtin`, `type_no_coercion`) and two expected `TypeError` cases (`no_arguments`, `two_arguments`).
- This clears the **fresh Linux native build and candidate conformance gate**, unlike the stale Windows executable. The run is independently reproducible from the committed branch but is **maintainer executed**, not assistant executed.
- Outstanding: naming/governance of provisional global `kasa_type_of` built-in, broader native regression suite, Windows build parity, browser integration, full pytest. No production/release certification.

**Merge decision:** hold until the project's lexical-review requirements or an explicitly approved experimental-name exception are resolved. The current implementation globally exposes `kasa_type_of` without an opt-in, so a provisional name alone does not constitute stable-language approval.

## Maintainer-authorized experimental merge — 2026-12-16

Maintainer explicitly requested **"MERGE AND PROCEED"** after reviewing the previously reported fresh Linux build/source/KBC1 passes and known outstanding gates. This provides authorization to merge the present **experimental technical identifier** `kasa_type_of`, **not** endorsement of its linguistic correctness or stable/public API status.

Governance exception for this merge: the provisional identifier is an engineering-only candidate, subject to the existing `docs/LANGUAGE_RESEARCH_POLICY.md` lexical review *before* any stable Kasa release or renaming decision. This is not a new Twi keyword and must not be marketed as linguistically validated. Track follow-up for the proposed term, native regressions, Windows build and browser compatibility. The feature does not impose new bytecode-format requirements and can be replaced or renamed while experimental.

Acceptance record: Python/JavaScript checks (maintainer reported), freshly rebuilt GNU C++ 13.3.0 Linux `kasa-native`, four native/KBC1 scenarios and two native error cases (maintainer supplied terminal transcript). Full native suite, Windows, browser/WASM and pytest not verified; merge is **not release certification**.
