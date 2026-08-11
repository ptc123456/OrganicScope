# OrganicScope verification

## Candidate identity

- Stage: `PRE_DEPLOY_CANDIDATE`
- Source commit: `05d04c423093660b4291b8abe053c363a7597026`
- Review revision: bound externally by the anonymous submission package to the exact HEAD containing this document; a Git commit cannot embed its own hash
- Contract source SHA-256: `90b48546ccddf5e9e37f82f870d007419eb91b7577c12444e548889f43c36de0`
- Private specification SHA-256: `175af974dcae5d8f321d9e418ba8e138ac9c428744aaddc71e613f15d7e98585`
- Network target: Studionet, chain ID `61999`
- Replacement contract and deployment transaction: intentionally blank before PRE_DEPLOY approval
- Deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`
- Candidate classification: intentionally frozen; no upgrader
- Exact deployment authorization: the user authorized self-deployment on Studionet from source commit `05d04c423093660b4291b8abe053c363a7597026` with source SHA-256 `90b48546ccddf5e9e37f82f870d007419eb91b7577c12444e548889f43c36de0`, using the selected wallet and frozen classification, only after PRE_DEPLOY approval

The previous frozen deployment is not source or live evidence for this candidate. No replacement address is present in `.env.example` or frontend runtime configuration.

## Steward request and closure

> Add an assessment timestamp and expiry that fail closed after source outages, and bind accepted listing publishers to the claimed seller or certified operation.

| Request | Contract behavior | Frontend/readback behavior | Regression evidence |
| --- | --- | --- | --- |
| Assessment timestamp | Every stored revision receives deterministic transaction-time Unix `assessed_at`. | Exact schema requires a positive integer and displays it in the decision panel and history. | Direct Mode fixes time with `direct_vm.warp`; client fixtures validate the exact field. |
| Bounded expiry | Complete assessments store `expires_at = assessed_at + 604800`; incomplete assessments store `expires_at = assessed_at`. Eligibility uses current transaction time and fails at `now >= expires_at`. | Exact expiry arithmetic is validated before success; a supported but expired assessment may truthfully read `eligible=false`. | Tests cover one second before expiry, the exact boundary, invalid expiry arithmetic, immediate incomplete expiry, and timestamp renewal. |
| Source outage | Listing/USDA render exceptions normalize to incomplete `UNRESOLVED` evidence when validators agree; that revision expires immediately. If validators cannot agree, no write occurs and any older support still expires at its fixed boundary. | Readback accepts only the exact appended revision; unresolved/unknown transaction states retain the journal. | Direct Mode covers initial source outage and outage reassessment with immediate ineligibility. |
| Publisher binding | Validators independently derive `publisher_binding`. `SUPPORTED_BY_RECORD` requires `CLAIMED_SELLER` or `CERTIFIED_OPERATION`; `MISMATCH`, `AMBIGUOUS`, or missing binding cannot enable eligibility. The binding is included in the decision and consensus projections through the decision fingerprint. | Exact enum validation, outcome re-derivation, fingerprint reproduction, and eligibility guards fail closed. UI discloses and displays the binding. | Direct Mode covers both accepted bindings, mismatch, ambiguity, missing binding, and validator conflict; frontend tests cover invalid binding/completeness and disclosure. |
| Auditable renewal | Every completed reassessment appends a new revision, including `UNCHANGED`, so fresh timestamps and expiry never rewrite history or disappear as a no-op. | Journal reconciliation requires exactly one appended revision and matching returned revision. | Direct and frontend tests reject an unchanged count and accept a timestamp-renewing `UNCHANGED` revision. |

## Reproducible checks

| Check | Command | Current result |
| --- | --- | --- |
| Frontend unit tests | `npm test -- --run` | 4 files, 64 passed, 1 historical opt-in live probe skipped |
| Production build | `npm run build` | Passed; non-blocking SDK chunk-size warning |
| Contract Direct Mode | `.venv-wsl/bin/python -m pytest tests/direct -q --cache-clear` | 104 passed |
| Contract lint/validation | `.venv-wsl/bin/genvm-lint check contracts/organic_scope.py` | Passed; 8 methods, 6 views, 2 writes, zero constructor arguments; informational newer-runner notice only |

## PRE_DEPLOY boundary

No replacement deployment, transaction, source readback, live assessment, or updated Vercel bundle exists yet. The exact source/hash/wallet/network/frozen deployment authorization is recorded above, but deployment remains prohibited until anonymous PRE_DEPLOY approval. POST_DEPLOY_TEST must prove deployed-source parity, timestamp/expiry readback, both accepted publisher-binding semantics, exact-boundary fail-closed eligibility, a handled source-outage path where safely reproducible, and a fresh timestamped reassessment.
