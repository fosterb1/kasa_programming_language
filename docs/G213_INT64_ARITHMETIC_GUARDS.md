# G2.1.3 — Signed-int64 arithmetic portability guards

Date: 2026-12-16
Status: **Implemented on development branch; awaiting cross-runtime tests.**

## Why this slice

RFC-0008 defines exact, arbitrary-precision integers as Kasa's intended semantics. Default native KBC1 still uses signed 64-bit integers; the native big-integer VM/KBC2 are optional experiments. Existing `kasa_abs` and `kasa_sum` must **not** be changed to truncate or reject exact integer results in the Python/JS reference engines just to match the current native restriction.

This change introduces opt-in Kasa source-level predicates for callers that need the **currently portable signed-64-bit subset**.

## New experimental math exports

`kasa_abs_int64_safe(n)` returns `atoro` for the signed 64-bit minimum (`-9223372036854775808`), whose positive magnitude exceeds signed 64-bit; otherwise `nokware` for assumed signed-int64 inputs.

`kasa_add_int64_safe(a,b)` returns `atoro` when adding two signed-int64 integers would exceed their signed range; otherwise `nokware`. It tests thresholds with subtraction rather than performing a possibly overflowing addition. No overflow-triggering addition occurs inside this predicate, assuming inputs are signed-int64 integers.

**Important limits:** These predicates assume **integer operands already individually within int64 range**. They do not validate operand types, decimals or values beyond int64. They do not throw errors, automatically protect `kasa_abs`/`kasa_sum`, change the native VM or establish general-purpose checked math. A future checked-sum API must evaluate each addition sequentially to avoid overflow even if the final total fits.

## Files changed and identities

- `stdlib/experimental/math.kasa` adds two functions without changing existing math functions.
- `stdlib/catalog.json` declares both exports and pins canonical LF SHA-256 `d972d1bdc93907455ad96a44243bd7f186b27589584677e190049360b2c3be18`.
- `scripts/link_kasa_stdlib.py` updates reviewed Git blob ID `c48dffdad6c23cb59289c5a27a75d4f6a795a41f`. GitHub source blob matched this ID.
- `tests/conformance_stdlib_foundation.json` adds two programs, bringing the shared corpus to **13** scenarios. The existing Python, Node JS and native/KBC1 drivers consume the same corpus.

## Required Windows tests — local/no cost

Run in the **Kasa language** checkout, not the Academy checkout:

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git fetch origin
git switch -c dev/g213-int64-arithmetic-guards-20261216 --track origin/dev/g213-int64-arithmetic-guards-20261216
$env:PYTHONPATH = (Resolve-Path .\src).Path
python scripts/validate_kasa_catalog.py
python -m pytest -q tests/test_stdlib_foundation.py tests/test_validate_kasa_catalog.py tests/test_link_kasa_stdlib.py tests/test_int64_boundary_conformance.py tests/test_arbitrary_integer_contract.py
node --test tests/test_stdlib_foundation.cjs
```

If branch already exists locally, switch to it and pull fast-forward instead, only with a clean working tree.

**Native build:** Do not trust an old binary as evidence for a new source checkout. Rebuild the default native executable first if your toolchain is already configured:

```powershell
cmake -S native -B build/kasa-local -DCMAKE_BUILD_TYPE=Release
cmake --build build/kasa-local --config Release --parallel 2
python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe
```

Native executable path may vary by generator; confirm that file exists before invoking it. The default native/KBC1 runner must pass the **13** programs through source run, compile, bytecode validation and bytecode execution.

**No successful Python/JS/native run has yet been claimed for this change.** Shared driver counts overlap; treat pass status as per-runner, not unique tests.

## Next and release boundaries

1. Make operands/type constraints explicit and portable before adding automatic checked arithmetic.
2. Investigate a checked, non-throwing sum API that guards intermediate additions, with a deliberate result representation.
3. Test the opt-in big-int native VM/KBC2 separately, without claiming it is the standard runtime.
4. Preserve pending real-browser WASM parity, Windows/macOS runtime certification and stable-import status.

No production deployment, paid CI, bytecode format change or broad public release is authorized by this work.

## Windows verification evidence and no-install fallback — 2026-12-16

User-supplied Windows PowerShell output:
- `python scripts/validate_kasa_catalog.py`: module exports printed for math including both new safety functions; full pass banner not pasted.
- `node --test tests/test_stdlib_foundation.cjs`: **13 passed, 0 failed**.
- `python -m pytest ...`: **not executed** because active Python 3.15 lacks `pytest` (`No module named pytest`).
- `cmake -S ...` / `cmake --build ...`: **not executed** because `cmake` command is unavailable in PATH.
- `python native/tests/stdlib_foundation_conformance.py build/kasa-local/Release/kasa-native.exe`: **13/13 passed**, testing native source and KBC1 paths using an **existing binary**. Its build revision/freshness is unverified; the compile commands did not run.

To avoid forcing an installation, `scripts/verify_g213_stdlib_no_pytest.py` was added. It imports the reference Kasa interpreter from the local `src` directory, validates the pinned catalog, and executes all 13 shared standard-library conformance cases with standard-library Python only. This new runner is **not yet reported as executed** and does not replace the broader pytest suites or fresh native build.

```powershell
cd C:\Users\User\kasa_programming_language
git status --short
git pull --ff-only
python scripts/verify_g213_stdlib_no_pytest.py
```

**Merge gate remains open** until the no-install Python check is reported passing, with any test scope exceptions documented. A CMake/native fresh build is a separate unresolved portability gate, not a silently passed step. Avoid re-running missing tools without purpose.

## Maintainer acceptance — 2026-12-16

Maintainer reports **PASSED** for `python scripts/verify_g213_stdlib_no_pytest.py` after the added no-dependency Python verification script was pulled. Prior recorded results: 13/13 Node tests and 13/13 native-source/KBC1 tests using the existing native executable. Full pytest suite was not run (pytest missing), and native fresh CMake build was not run (CMake missing), so **fresh native build parity and full pytest regressions remain open**. No independent assistant-side execution is claimed; approval is based on maintainer-reported local results and the isolated code/diff review. The opt-in predicates assume signed-int64 inputs; no automatic overflow or input-type enforcement is shipped.

Under standing authorization to merge individually verified phases, accept this narrow experimental G2.1.3 slice while leaving the outstanding full-build/release gates explicitly unresolved. Do not claim a stable/production release.
