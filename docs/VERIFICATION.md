# OrganicScope verification

## PRE_DEPLOY revision

- Deployable source commit: `f6c430846a584576ea7b8206c4e8488c244482a6`
- Reviewed code commit: `f6c430846a584576ea7b8206c4e8488c244482a6`
- Hash input: UTF-8 bytes emitted by `git show f6c430846a584576ea7b8206c4e8488c244482a6:contracts/organic_scope.py`
- SHA-256: `5fa46bc70b3d2ab43155bed4de92b5cb6df41729ae558b51faa49741037c7b53`
- Private approved specification: `SPECIFICATION.md`
- Specification SHA-256: `8fa18237859b735888ab0644bf28bb8993c480a566c8f59b6c66b3e11a39d461`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

The user confirmed on 2026-08-09 that the frozen decision is understood, defects require a new address, and only the user will sign the Studionet deployment.

## Reproducible checks

- `PYTHONUTF8=1 .venv-wsl/bin/gltest tests/direct/ -q` → 37 passed.
- `PYTHONUTF8=1 .venv-wsl/bin/genvm-lint check contracts/organic_scope.py --json` → lint passed 3; validation passed; 8 methods, 6 views, 2 writes, no constructor arguments; informational I200 only.
- `npm test -- --run` → 3 files and 12 tests passed.
- `npm run build` → TypeScript and Vite build passed; non-blocking SDK chunk-size warning only.

## PRE_DEPLOY reviewer closure

| Reviewer blocker | Closure evidence |
| --- | --- |
| Frozen decision | Confirmation above, manifest, and `docs/RECOVERY.md`. |
| Deployment authorization | User-selected wallet and self-deployment confirmation above. |
| Recovery manifest/runbooks | `docs/DEPLOYMENT_MANIFEST.template.json` and both reset procedures in `docs/RECOVERY.md`. |
| Source-hash ambiguity | Exact Git object input, command, and digest above. |
| Restart-safe writes | `src/organicScopeClient.ts` persists the hash and method-specific readback intent before waiting, reconciles it before retry, and clears it only after authoritative readback. Malformed persistence blocks new writes. Tests cover unresolved finality, terminal failure, restart recovery, transient readback failure, successful readback, and malformed state in `src/transactionJournal.test.ts`. |
| Wallet lifecycle | `src/App.tsx` handles account, chain, and disconnect events and exposes switch/disconnect recovery; event tests are in `src/walletProviders.test.ts`. |
| Public URL boundary | `contracts/organic_scope.py` uses the standard `ipaddress` parser and rejects non-global IPv4/IPv6 literals, reserved local hostnames, credentials, malformed ports, and invalid hostname syntax; direct tests cover the rejection matrix. |
| Consensus identity boundary | Consensus binds normalized listing SKU/variant and certifier identity; direct tests prove prose-only variation passes while certifier and SKU conflicts fail. |
| Calendar-date boundary | `_canonical_date` uses deterministic calendar validation, including month lengths and leap years; direct tests cover valid ISO/US forms and invalid dates fail closed. |

Contract address, deployment transaction, Explorer transaction, live readback, and live web evidence remain intentionally empty until POST_DEPLOY_TEST.

## Superseded live diagnostic

- Diagnostic contract: `0x137135f0eCB08b01eBa583501A52658166988121`
- Deployment transaction: `0x5357adeadc86d2bc1cce165b922a3fc5190699b9b33ee152370a1d436553c8ce` — `FINALIZED`, `MAJORITY_AGREE`, validator execution `SUCCESS`, source parity verified.
- Assessment transaction: `0x86c7c7e3f13dc21d5841518a0dcb9858970ad7c8cbb80c4b667e124821f31d37` — `UNDETERMINED`, `MAJORITY_DISAGREE` after four rounds.
- Readback after failure: `get_total_listings()` returned `0`; no state was written.

The diagnostic showed that leaders consistently extracted the official USDA evidence but produced materially equivalent summaries with different breadth and wording. One round also treated the documented physical-item limitation as missing evidence. This re-review revision additionally binds normalized certifier identity and listing SKU/variant, and rejects impossible calendar dates before consensus. The superseded address must not be configured in the frontend or presented as the current release.
