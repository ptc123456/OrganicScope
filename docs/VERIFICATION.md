# OrganicScope verification

## Candidate identity

- Stage: `PRE_DEPLOY_CANDIDATE`
- Source commit: `a0722906713fa42b18ceaa8771c5e717c65c8a99`
- Review revision: bound externally by the anonymous submission package to the exact HEAD containing this document
- Contract source SHA-256: `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`
- Private specification SHA-256: `1f2fa7f0631c0b66e13e37f4dee8d0fb3f66a5babec0815606abfd1224e573a0`
- Network target: Studionet, chain ID `61999`
- Replacement contract and deployment transaction: intentionally blank before PRE_DEPLOY approval
- Deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`
- Candidate classification: intentionally frozen; no upgrader
- Exact deployment authorization: user-authorized self-deployment on Studionet from source commit `a0722906713fa42b18ceaa8771c5e717c65c8a99` with source SHA-256 `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`, using the selected wallet, only after PRE_DEPLOY approval

No superseded address is present in `.env.example` or candidate runtime configuration.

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
| Frontend unit tests | `npm test -- --run` | 4 files, 64 passed |
| Production build | `npm run build` | Passed; non-blocking SDK chunk-size warning |
| Contract Direct Mode | `.venv-wsl/bin/python -m pytest tests/direct -q --cache-clear` | 104 passed |
| Contract lint/validation | `.venv-wsl/bin/genvm-lint check contracts/organic_scope.py` | Passed; 8 methods, 6 views, 2 writes, zero constructor arguments; informational newer-runner notice only |

## PRE_DEPLOY boundary

The diagnostic address and transactions are evidence of the discovered instability, not candidate deployment evidence. Exact source/hash/wallet/frozen authorization is recorded above; deployment remains prohibited until anonymous PRE_DEPLOY approval. POST_DEPLOY_TEST must then prove deployed-source parity, finalized registration, both model descriptions normalizing to the canonical accepted binding, and a finalized `UNCHANGED` reassessment with a later timestamp and renewed expiry.
