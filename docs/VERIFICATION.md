# OrganicScope verification

## PRE_DEPLOY candidate revision

- Deployable source commit: `12999871e59c0f37c88d3e8d9b17d9b84454e335`
- Reviewed code commit: `12999871e59c0f37c88d3e8d9b17d9b84454e335`
- Hash input: UTF-8 bytes emitted by `git show 12999871e59c0f37c88d3e8d9b17d9b84454e335:contracts/organic_scope.py`
- SHA-256: `3e134a385dde1c3dc4aa5d6097112caabd9ba27229192a4afe756ce8b5279dfe`
- Private candidate specification: `SPECIFICATION.md`
- Specification SHA-256: `bc4fb0fc3999cad0a635010ad789b80efa264aa983572cd5a3f4362450ca694b`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

The user confirmed that the frozen decision is understood and only the user will sign Studionet deployments. The authorization for review commit `4129108c3a17ce39046dffdc4be1c17598f83521` was invalidated by this Unicode-host correction; this candidate requires fresh exact-revision authorization before deployment.

## Reproducible checks

- `.venv-wsl/bin/python -m pip check` → no broken requirements.
- `PYTHONUTF8=1 .venv-wsl/bin/gltest tests/direct/ -q` → 51 passed, including exact comparative-principle/payload wiring, historical identity-change paths, ASCII and Unicode numeric IPv4 aliases, and invalid port ranges; `cloudpickle==3.1.2` is dev-only.
- `PYTHONUTF8=1 .venv-wsl/bin/genvm-lint check contracts/organic_scope.py --json` → lint passed 3; validation passed; 8 methods, 6 views, 2 writes, no constructor arguments; informational I200 only.
- `npm test -- --run` → 3 files and 12 tests passed.
- `npm run build` → TypeScript and Vite build passed; non-blocking SDK chunk-size warning only.

## PRE_DEPLOY controls

| Reviewer blocker | Closure evidence |
| --- | --- |
| Frozen decision | Confirmation above, manifest, and `docs/RECOVERY.md`. |
| Deployment authorization | User-selected wallet is recorded; fresh exact-revision confirmation remains required before deployment. |
| Recovery manifest/runbooks | `docs/DEPLOYMENT_MANIFEST.template.json` and both reset procedures in `docs/RECOVERY.md`. |
| Source-hash ambiguity | Exact Git object input, command, and digest above. |
| Restart-safe writes | `src/organicScopeClient.ts` persists the hash and method-specific readback intent before waiting, reconciles it before retry, and clears it only after authoritative readback. Malformed persistence blocks new writes. Tests cover unresolved finality, terminal failure, restart recovery, transient readback failure, successful readback, and malformed state in `src/transactionJournal.test.ts`. |
| Wallet lifecycle | `src/App.tsx` handles account, chain, and disconnect events and exposes switch/disconnect recovery; event tests are in `src/walletProviders.test.ts`. |
| Public URL boundary | Raw DNS labels are restricted to ASCII letters, digits, and hyphens; Unicode labels, including numeric aliases normalized by IDNA, are rejected, while legitimate internationalized domains must be supplied in canonical ASCII/punycode form. The standard `ipaddress` parser rejects non-global IPv4/IPv6 literals and legacy hexadecimal/noncanonical numeric aliases; credentials, ports outside `1..65535`, reserved local hostnames, and invalid syntax also fail closed. Direct tests cover the rejection matrix. |
| Consensus identity boundary | GenLayer Comparative Equivalence requires exact decision/status/date/revision/history agreement and semantic non-contradiction for listing, operation, scope, SKU/variant, and certifier identity. Direct tests prove prose-only variation passes while certifier and SKU conflicts fail. |
| Calendar-date boundary | `_canonical_date` uses deterministic calendar validation, including month lengths and leap years; direct tests cover valid ISO/US forms and invalid dates fail closed. |
| Reassessment history boundary | Leader and validators independently classify the current evidence against the previous accepted identity as `UNCHANGED`, `MATERIAL_CHANGE`, or `AMBIGUOUS`. Unchanged decisions reject; material identity changes append; ambiguous comparisons append an `UNRESOLVED` safety record. Tests cover SKU, certifier, operation, scope, official revision, prose drift, and invalid history classification. |
| EqComparative harness boundary | The test-only template hook asserts the complete principle byte-for-byte, decodes actual leader and validator payloads, and checks each intended differing field before returning the simulated comparator verdict. Dedicated negative tests prove weakened principle text and missing payload differences fail. Real semantic judgment remains POST_DEPLOY_TEST evidence. |

Contract address, deployment transaction, Explorer transaction, live readback, and live web evidence remain intentionally empty until POST_DEPLOY_TEST.

## Superseded live diagnostics

- Diagnostic contract: `0x137135f0eCB08b01eBa583501A52658166988121`
- Deployment transaction: `0x5357adeadc86d2bc1cce165b922a3fc5190699b9b33ee152370a1d436553c8ce` — `FINALIZED`, `MAJORITY_AGREE`, validator execution `SUCCESS`, source parity verified.
- Assessment transaction: `0x86c7c7e3f13dc21d5841518a0dcb9858970ad7c8cbb80c4b667e124821f31d37` — `UNDETERMINED`, `MAJORITY_DISAGREE` after four rounds.
- Readback after failure: `get_total_listings()` returned `0`; no state was written.

This first diagnostic showed that leaders consistently extracted the official USDA evidence but produced materially equivalent summaries with different breadth and wording. One round also treated the documented physical-item limitation as missing evidence.

- Second diagnostic contract: `0x602bCE68d5168AAaE58644cB885EFCd54621900c`
- Deployment transaction: `0xfbe11004ae68246b3af23c9488ba830f4f3408d71c47cb31e88507f45915dc2d` — `FINALIZED`, `MAJORITY_AGREE`, four validator executions `SUCCESS`, deployed source SHA-256 `5fa46bc70b3d2ab43155bed4de92b5cb6df41729ae558b51faa49741037c7b53`, initial readback `get_total_listings() == 0`.
- Assessment transaction: `0x512b6543bee4440f082299ef7b100406364f95d27c4d630b8014b673fd715829` — `CANCELED`, `NO_MAJORITY`, `max_recovery_cycles_exceeded`, recovery count `3`.
- Single controlled retry: `0x2306ea39273f608622d50c48fa50f788075217699f1adf51371fc1944c3f4d21` — `CANCELED`, `NO_MAJORITY`, `max_recovery_cycles_exceeded`, recovery count `3`.
- Authoritative readback after both failures: `get_total_listings() == 0`; neither write changed state.

The repeated failure proved that exact fingerprints over dynamic web/LLM identity text were not a stable equivalence boundary. The candidate replacement uses GenLayer's official Comparative Equivalence Principle: exact decision fields, normalized dates, and current-to-previous history relation must agree; rich identity evidence must not contradict semantically; audit-hash differences caused only by permitted wording variation do not force disagreement. A separate decision fingerprint distinguishes prose drift from material historical change without weakening current-execution consensus. Both diagnostic addresses are frozen and superseded; neither may be configured in the frontend or presented as the current release.
