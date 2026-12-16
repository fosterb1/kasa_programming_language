# G2.1.4 — Experimental checked signed-int64 summation

Date: 2026-12-16
Status: **Implemented; local cross-runtime verification pending.**

## Problem and solution

Native default KBC1 is limited to signed 64-bit integer values; the Python and JavaScript Kasa runtimes retain exact arbitrary-precision integer semantics under RFC-0008. The existing `kasa_sum` remains unchanged.

New math helper `kasa_sum_int64_checked(values)` makes an opt-in, **sequential** signed-int64 checked summation:

- Input contract: a list whose items are already signed 64-bit integers. **No runtime type checking is performed in this slice.**
- It starts at zero and calls `kasa_add_int64_safe(total, current_item)` before every addition.
- If adding the next element exceeds signed int64, returns `[atoro, 0]` immediately **without evaluating the unsafe addition**. The second element is a placeholder, not a valid sum.
- If all additions are safe, returns `[nokware, total]`, including `[nokware, 0]` for an empty list.
- List order matters: `[MAX, 1, -1]` fails at the second item despite a mathematically representable final total, while `[MAX, -1, 1]` succeeds.
- Does not mutate its input list.

Example Kasa:

```kasa
ka kasa_sum_int64_checked([9223372036854775807, 1, -1])
# [atoro, 0]
ka kasa_sum_int64_checked([9223372036854775807, -1, 1])
# [nokware, 9223372036854775807]
```

This is **not** a general-purpose checked-arithmetic API, exception handler, input validator or production financial function.

## Change review

- `stdlib/experimental/math.kasa`: adds one new helper; existing math and integer semantics unchanged.
- `stdlib/catalog.json`: exports `kasa_sum_int64_checked`; SHA-256 canonical LF pin `ca3706a5ba1425c3dd395b041500e1819f0c4d660586a70597658d00e2e7b839`.
- `scripts/link_kasa_stdlib.py`: Git blob pin `e32a5cc41f22188b047592ba6a3296474a53115c`, independently matched against GitHub's committed source blob.
- `tests/conformance_stdlib_foundation.json`: three programs added, expanding **13 → 16** shared success/overflow conformance scenarios.
- `scripts/verify_g214_stdlib_no_pytest.py`: zero-install Python reference and pinned catalog test runner.

No parser, bytecode specification, native compiler, browser framework, financial ledger data or Academy deployment changed.

## Windows local verification (no new downloads)

From Kasa language repo:

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g214-checked-int64-sum-20261216 --track origin/dev/g214-checked-int64-sum-20261216
python scripts/verify_g214_stdlib_no_pytest.py
node --test tests/test_stdlib_foundation.cjs
```

If this local branch already exists, `git switch dev/g214-checked-int64-sum-20261216` and `git pull --ff-only` instead. Do not overwrite local uncommitted work.

Optional native source / KBC1 tests using current installed executable:

```powershell
python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe
```

An existing executable can execute freshly generated Kasa source and KBC1 via the test driver but does **not** prove that the native executable was freshly built from this checkout. The full native rebuild and pytest suites remain separately unverified where CMake/pytest are not available. If the binary cannot handle the new function, record the actual failure rather than silently skipping it.

## Acceptance

Before a normal merge into `main`, record passing catalog+Python 16/16, Node 16/16, and native/KBC1 16/16 with toolchain freshness limitations explicitly noted. Keep experimental source-level API status and do not advertise production-grade overflow handling. Next: numeric type and operand-domain validation, and a stable structured failure result contract.

## Maintainer acceptance — 2026-12-16

The maintainer confirmed **ALL PASSED** in response to the requested local Python 16-case verifier, Node 16-case conformance runner, and native-source/KBC1 16-case runner. Individual command logs were not pasted for this checkpoint; therefore these are **maintainer-reported results**, not independent CI or assistant-side runtime test evidence. The native test uses an existing executable; its build freshness remains unverified, and the previously unavailable pytest/CMake tools mean full regression/build certification is not implied.

Final GitHub branch review found exactly the six scoped files described above, no commits behind `main`, and confirmed the checked-sum function checks additions before performing them. The actual GitHub blob of `stdlib/experimental/math.kasa` matches the legacy linker source pin `e32a5cc41f22188b047592ba6a3296474a53115c`. Experimental numeric-operand assumptions and all release limitations remain unchanged.

**Merge eligibility:** isolated G2.1.4 checked-summation source/test/doc change eligible for a normal merge commit under standing per-phase authorization; do not treat this as general input validation, guaranteed fresh native verification, or production readiness.
