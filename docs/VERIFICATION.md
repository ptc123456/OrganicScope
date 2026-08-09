# OrganicScope verification

## PRE_DEPLOY candidate revision

- Deployable source commit: `59c2bf10a704da8e0855d0e17edb77fc4c19a42a`
- Reviewed code commit: `59c2bf10a704da8e0855d0e17edb77fc4c19a42a`
- Hash input: UTF-8 bytes emitted by `git show 59c2bf10a704da8e0855d0e17edb77fc4c19a42a:contracts/organic_scope.py`
- SHA-256: `9cd75b343a9c67cd4d0c9e36a94b6018b0f750a74f518e2ce6e3ceb00645feb9`
- Private candidate specification: `SPECIFICATION.md`
- Specification SHA-256: `e3c336639daf095d6b644c66f52b97a2d619dc6be7578a131f378fae91291a72`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

The user confirmed that the frozen decision is understood and only the user will sign Studionet deployments. The PRE_DEPLOY approval for `fc4e7cec2deb35b917c9e87a14276d67a7954e90` and its deployment authorization were invalidated by this performance-remediation source change. This candidate requires fresh exact-revision PRE_DEPLOY approval and user authorization before deployment.

## Reproducible checks

- `.venv-wsl/bin/python -m pip check` → no broken requirements.
- `PYTHONUTF8=1 .venv-wsl/bin/gltest tests/direct/ -q` → 54 passed, including custom-validator consequence projection, successful unchanged no-op, historical identity-change paths, ASCII and Unicode numeric IPv4 aliases, and invalid port ranges; `cloudpickle==3.1.2` is dev-only.
- `PYTHONUTF8=1 .venv-wsl/bin/genvm-lint check contracts/organic_scope.py --json` → lint passed 3; validation passed; 8 methods, 6 views, 2 writes, no constructor arguments; informational I200 only.
- `npm test -- --run` → 3 files and 15 tests passed.
- `npm run build` → TypeScript and Vite build passed; non-blocking SDK chunk-size warning only.

## PRE_DEPLOY controls

| Reviewer blocker | Closure evidence |
| --- | --- |
| Frozen decision | Confirmation above, manifest, and `docs/RECOVERY.md`. |
| Deployment authorization | User-selected wallet is recorded; fresh exact-revision confirmation remains required before deployment. |
| Recovery manifest/runbooks | `docs/DEPLOYMENT_MANIFEST.template.json` and both reset procedures in `docs/RECOVERY.md`. |
| Source-hash ambiguity | Exact Git object input, command, and digest above. |
| Restart-safe writes | `src/organicScopeClient.ts` persists and exposes the hash before waiting, reconciles it before retry, and clears it only after authoritative readback. Reassessment readback accepts exactly one append or an exact unchanged no-op. Malformed persistence and ambiguous counts block new writes. Tests cover journal recovery and append/no-op count classification. |
| Wallet lifecycle | `src/App.tsx` handles account, chain, and disconnect events and exposes switch/disconnect recovery; event tests are in `src/walletProviders.test.ts`. |
| Public URL boundary | Raw DNS labels are restricted to ASCII letters, digits, and hyphens; Unicode labels, including numeric aliases normalized by IDNA, are rejected, while legitimate internationalized domains must be supplied in canonical ASCII/punycode form. The standard `ipaddress` parser rejects non-global IPv4/IPv6 literals and legacy hexadecimal/noncanonical numeric aliases; credentials, ports outside `1..65535`, reserved local hostnames, and invalid syntax also fail closed. Direct tests cover the rejection matrix. |
| Consensus identity boundary | Each validator independently refetches both sources and performs one extraction. A deterministic projection requires exact consequence/status/date/revision/history agreement plus punctuation/case-normalized listing, operation, scope, SKU/variant, claim, and certifier identities. Direct tests prove prose-only variation passes while every bound identity conflict fails. |
| Calendar-date boundary | `_canonical_date` uses deterministic calendar validation, including month lengths and leap years; direct tests cover valid ISO/US forms and invalid dates fail closed. |
| Reassessment history boundary | Leader and validators independently classify current evidence against the previous accepted identity. `UNCHANGED` returns the prior revision as a successful no-op; material changes append; ambiguity appends `UNRESOLVED`. Tests cover SKU, certifier, operation, scope, official revision, prose drift, and invalid classification. |
| Latency root cause | The superseded implementation performed two five-second renders, one extraction LLM, and a second comparator LLM per validator. The candidate uses no fixed listing wait, a one-second USDA wait, one extraction LLM, and deterministic comparison. The frontend exposes the persisted hash immediately and allows later reconciliation. Actual improvement remains a required live measurement. |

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

The repeated failure proved that exact fingerprints over dynamic web/LLM identity text were not a stable equivalence boundary. The third diagnostic therefore used GenLayer's Comparative Equivalence Principle: exact decision fields, normalized dates, and current-to-previous history relation had to agree while rich identity evidence could vary only semantically. A separate decision fingerprint distinguished prose drift from material historical change. Those first two diagnostic addresses are frozen and superseded; neither may be configured in the frontend or presented as the current release.

- Third diagnostic contract: `0x43Ef2E5a2F1Ec0865A8566a9A4A29d7d9C3ba585`
- Deployment transaction: `0xc5bbf69ab7d3b76293fb89b9d80d8e92c0338632cbd88cae3e50ad8a77a06159` — `FINALIZED`, `MAJORITY_AGREE`, leader execution `SUCCESS`, correct deployment wallet, deployed source SHA-256 `3e134a385dde1c3dc4aa5d6097112caabd9ba27229192a4afe756ce8b5279dfe`, and initial readback `get_total_listings() == 0`.
- Supported registration: `0xd7f040088e8001a451139f23fcb7b5f3ddfb0f6b201d8b74f299d5aad929007b` — `FINALIZED`, `MAJORITY_AGREE`, leader execution `SUCCESS`; listing `1` read back as `SUPPORTED_BY_RECORD`, eligible, operation `Wildly Organic, LLC`, scope `HANDLING`, SKU `BALT14`, official revision `2026-06-09`.
- Unchanged reassessment: `0x404f79a0be6198f127502ac4242089edf53f56e70541a380f569bb17c850d82f` — `FINALIZED`, `MAJORITY_AGREE`, but leader execution `ERROR`; no state was written and assessment count remained `1`. Receipt timestamps show about 135 seconds from pending to accepted, with the slowest validator needed for quorum dominating elapsed time.

This third diagnostic proved the semantic result but exposed the unacceptable latency/error path. It performed two five-second renders and an extraction plus comparative LLM call on every validator. The replacement candidate removes the comparator call, reduces fixed render waits from ten seconds to one, and turns exact unchanged evidence into a successful no-op. The address remains frozen and is now superseded diagnostic evidence only.
