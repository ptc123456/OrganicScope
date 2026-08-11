# OrganicScope verification

## Candidate identity

- Stage: `POST_GITHUB_VERCEL_FINAL_CANDIDATE`
- Source commit: `a0722906713fa42b18ceaa8771c5e717c65c8a99`
- Review revision: bound externally by the anonymous submission package to the exact HEAD containing this document
- Contract source SHA-256: `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`
- Private specification SHA-256: `1f2fa7f0631c0b66e13e37f4dee8d0fb3f66a5babec0815606abfd1224e573a0`
- Network target: Studionet, chain ID `61999`
- Contract: `0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB`
- Deployment transaction: `0x787b44e61c11982b4d633e046fccdee71b7bb552a1aa2fac0307eb6429f4d183`
- Deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`
- Candidate classification: intentionally frozen; no upgrader
- Exact deployment authorization: user-authorized self-deployment on Studionet from source commit `a0722906713fa42b18ceaa8771c5e717c65c8a99` with source SHA-256 `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`, using the selected wallet, only after PRE_DEPLOY approval

`.env.example` and tracked `.env.production` bind the replacement address. Superseded addresses are absent from candidate runtime configuration.

## Root-cause evidence and closure

The superseded frozen diagnostic deployment `0x2795257A0BF9B071577cb59d2F4d5fAc7E063d9c` proved timestamps, expiry and both permitted publisher interpretations, but three finalized revisions alternated:

- revision `0`: `CERTIFIED_OPERATION`;
- revision `1`: `CLAIMED_SELLER`;
- revision `2`: `CERTIFIED_OPERATION`.

All three were complete `SUPPORTED_BY_RECORD` assessments of the same frozen evidence, but the exact accepted subtype participated in the decision fingerprint, so revisions `1` and `2` were false `MATERIAL_CHANGE` renewals. Repeating writes would only sample validator/model choice and was stopped.

The candidate closes the root cause before another deployment:

- model outputs `CLAIMED_SELLER` and `CERTIFIED_OPERATION` are normalized to stored `ACCEPTED_SELLER_OR_OPERATION`;
- `MISMATCH` and `AMBIGUOUS` remain distinct fail-closed consequences;
- decision, consensus, history and eligibility use the canonical stored value;
- accepted-subtype variation therefore cannot change the decision fingerprint or prevent a live `UNCHANGED` renewal;
- the UI and authoritative readback validator accept only the canonical stored schema.

Direct regression changes the validator payload from `CLAIMED_SELLER` to `CERTIFIED_OPERATION`, proves validator agreement, appends a new revision, and verifies `UNCHANGED` with an identical decision fingerprint. Separate tests retain rejection of publisher mismatch, ambiguity, missing binding and consequential disagreement.

## Steward request and closure

> Add an assessment timestamp and expiry that fail closed after source outages, and bind accepted listing publishers to the claimed seller or certified operation.

| Request | Candidate behavior | Regression evidence |
| --- | --- | --- |
| Assessment timestamp | Every stored revision receives deterministic transaction-time Unix `assessed_at`. | Direct Mode fixes time and verifies stored values. |
| Bounded expiry | Complete assessments store `expires_at = assessed_at + 604800`; incomplete assessments expire immediately; eligibility fails at `now >= expires_at`. | Tests cover one second before expiry, exact boundary, invalid arithmetic, outage expiry and renewal. |
| Source outage | Agreed render failure stores incomplete `UNRESOLVED` evidence with immediate expiry; validator disagreement writes nothing and older support still expires. | Initial and reassessment outage regressions remain present. |
| Publisher binding | Only seller/operation matches normalize to `ACCEPTED_SELLER_OR_OPERATION`; third-party mismatch and ambiguity cannot enable eligibility. | Both accepted raw labels normalize identically; invalid paths remain fail closed. |
| Auditable renewal | Every completed reassessment appends; semantically identical accepted publisher descriptions produce `UNCHANGED` with a renewed timestamp and expiry. | Direct Mode proves accepted-label variation is consensus- and history-equivalent. |

## Reproducible checks

| Check | Command | Current result |
| --- | --- | --- |
| Frontend unit tests | `npm test -- --run` | 4 files, 64 passed, 1 opt-in live probe skipped |
| Read-only live probe | `$env:VITE_LIVE_RECEIPT_PROBE='1'; npm test -- --run src/organicScopeClient.test.ts` | Verifies replacement receipts and authoritative unchanged state; no transaction submitted |
| Production build | `npm run build` | Passed; non-blocking SDK chunk-size warning |
| Production-preview browser smoke | `npm run preview -- --host 127.0.0.1 --port 4174` | Loaded listing `1` from the replacement Studionet contract; displayed revision `1`, `SUPPORTED_BY_RECORD`, `ACCEPTED_SELLER_OR_OPERATION`, `UNCHANGED`, eligibility `TRUE`, assessment/expiry timestamps and both append-only revisions; no browser console errors |
| Contract Direct Mode | `.venv-wsl/bin/python -m pytest tests/direct -q --cache-clear` | 104 passed |
| Contract lint/validation | `.venv-wsl/bin/genvm-lint check contracts/organic_scope.py` | Passed; 8 methods, 6 views, 2 writes, zero constructor arguments; informational newer-runner notice only |

## Live Studionet evidence

- Deployment `0x787b44e61c11982b4d633e046fccdee71b7bb552a1aa2fac0307eb6429f4d183`: `FINALIZED / MAJORITY_AGREE`, leader `SUCCESS / return`, sender matches the selected wallet, zero-state listing count `0`.
- `gen_getContractCode` for `0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB` reproduces SHA-256 `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`.
- Registration `0x1a4b2c57cdbb2c442bdb2ce769dbd57213f149fe5d38c0ca74a88e87874f5fe0`: `FINALIZED / MAJORITY_AGREE`, leader `SUCCESS / return`, listing ID `1`.
- Revision `0`: `SUPPORTED_BY_RECORD`, stored `ACCEPTED_SELLER_OR_OPERATION`, `INITIAL`, complete evidence, `assessed_at=1786440755`, `expires_at=1787045555`, exactly `604800` seconds, eligible `true`.
- Reassessment `0xe8e02996319479c4444d98ecff78711e52239a8e2b594256914ea54ea415f9c1`: `FINALIZED / MAJORITY_AGREE`, leader `SUCCESS / return`, revision `1`.
- Revision `1`: `SUPPORTED_BY_RECORD`, stored `ACCEPTED_SELLER_OR_OPERATION`, `UNCHANGED`, complete evidence, `assessed_at=1786440924`, `expires_at=1787045724`, exactly `604800` seconds, eligible `true`.
- Revisions `0` and `1` share decision fingerprint `76e5cd4c1571fedc9dee7a817427195ae425f777c1d61cfa40c59b043db3d3f1`; revision `1` advances timestamp and expiry while preserving the semantic decision.
- Exact-boundary expiry and handled-outage behavior remain deterministically proven in Direct Mode; forcing a real official-source outage is not safe or reproducible.

## Public release evidence

- GitHub repository: `https://github.com/ptc123456/OrganicScope`; public `main` contains release-code commit `3cdd7772815599d7e699a88b629a78ea63a3cd7a`.
- Vercel team/project: `shingg/organic-scope`.
- Production deployment: `dpl_ErKDzRJvp9WaM7tsBvmUYiLqCWRY`, status `READY`, target `production`.
- Deployment URL: `https://organic-scope-mjxyjr9ti-shingg.vercel.app`.
- Canonical alias: `https://organic-scope.vercel.app`.
- Vercel production environment `VITE_CONTRACT_ADDRESS` is bound to `0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB`.
- Local and production bundles both use `index-BdPafLw3.js`, contain `609460` bytes and reproduce SHA-256 `38feffb9a54f75ce1d41f4420659537f72348ed054c55bb202b40fa96b42969a`.
- The production bundle contains the current contract address exactly once and the superseded public address zero times.
- Live browser smoke loaded listing `1` without connecting a wallet and displayed revision `1`, `SUPPORTED_BY_RECORD`, eligibility `TRUE`, canonical publisher binding, `UNCHANGED`, assessment/expiry timestamps and both append-only revisions with no console errors.
- Selecting `Connect wallet` opened an explicit provider-selection dialog; no provider was silently selected and no account request or transaction was made.

The exact final presentation revision is bound externally by the anonymous `POST_GITHUB_VERCEL_FINAL` package. No additional contract write is required.
