# OrganicScope

OrganicScope is a GenLayer dapp that checks whether an exact public organic product claim is supported by the current USDA Organic INTEGRITY record for a ten-digit NOP operation ID.

It evaluates the relationship between two public records. It does not issue an organic certificate, inspect physical goods, or prove supply-chain custody.

**Status:** canonical publisher-equivalence replacement deployed and live-tested on Studionet; POST_DEPLOY_TEST is approved and the updated production web release is live. Final anonymous release review remains pending.

## Verified links

- [Replacement Studionet contract](https://explorer-studio.genlayer.com/address/0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB)
- [Deployment transaction](https://explorer-studio.genlayer.com/tx/0x787b44e61c11982b4d633e046fccdee71b7bb552a1aa2fac0307eb6429f4d183)
- [Canonical registration](https://explorer-studio.genlayer.com/tx/0x1a4b2c57cdbb2c442bdb2ce769dbd57213f149fe5d38c0ca74a88e87874f5fe0)
- [Unchanged reassessment](https://explorer-studio.genlayer.com/tx/0xe8e02996319479c4444d98ecff78711e52239a8e2b594256914ea54ea415f9c1)
- [Live app](https://organic-scope.vercel.app)

## Trust problem

A seller may cite a certificate belonging to another operation, an inactive operation, or a scope that does not cover the advertised product. An unrelated marketplace, retailer, mirror, or affiliate may also publish a page repeating the claim. A marketplace or challenger can select the wrong record or apply opaque matching rules. None of those parties can submit the verdict directly.

OrganicScope freezes the listing URL, operation ID, seller, product, optional SKU, and exact claim before validators evaluate the public evidence.

## Why GenLayer is essential

Operation identifiers, statuses, and dates are deterministic. The necessary nondeterministic judgment is whether differently worded listing content, operation identity, certified scope, and product descriptions materially support the frozen claim.

Each validator independently renders the product page and the contract-derived USDA profile, extracts the consequential fields, and compares semantic identity, publisher ownership, and product scope. Model descriptions `CLAIMED_SELLER` and `CERTIFIED_OPERATION` are canonicalized to `ACCEPTED_SELLER_OR_OPERATION` because both satisfy the same publisher trust boundary. Consensus controls a timestamped on-chain assessment and marketplace-eligibility signal. Missing, conflicting, incomplete, or expired evidence fails closed.

## How it works

1. A seller or marketplace enters the public listing, ten-digit NOP ID, seller, product, optional SKU, and exact organic claim.
2. A user explicitly chooses a wallet provider and submits `register_and_assess`.
3. Validators independently retrieve both public sources and agree on the consequential assessment fields.
4. The contract stores `assessed_at` and a deterministic expiry. Complete evidence is valid for seven days; incomplete evidence or a handled source outage expires immediately.
5. After `FINALIZED`, successful execution, and authoritative readback, the UI displays the stored outcome, publisher binding, timestamps, and eligibility.
6. Anyone can call `reassess(listing_id)`. Every completed recheck appends an auditable timestamped revision, including unchanged evidence.

## Architecture

- `contracts/organic_scope.py` is the source of truth for frozen listings, assessment history, outcomes, and eligibility.
- `src/` is a React/Vite client that performs contract reads and wallet-signed writes directly on Studionet.
- There is no backend, relayer, database, or off-chain verdict authority.
- USDA and product pages are evidence inputs; only finalized contract state is presented as the result.

## Intelligent Contract

Public write methods:

- `register_and_assess(listing_url, nop_id, seller_name, product_name, sku_variant, organic_claim)`
- `reassess(listing_id)`

Public views:

- `get_total_listings()`
- `get_listing(listing_id)`
- `get_assessment_count(listing_id)`
- `get_assessment(listing_id, revision_index)`
- `get_current_assessment(listing_id)`
- `get_marketplace_eligibility(listing_id)`

Possible outcomes are `SUPPORTED_BY_RECORD`, `OPERATION_IDENTITY_MISMATCH`, `STATUS_INVALID`, `SCOPE_OR_PRODUCT_MISMATCH`, `PRODUCT_MAPPING_AMBIGUOUS`, and `UNRESOLVED`. Eligibility is true only for the current `SUPPORTED_BY_RECORD` assessment.

Consensus binds the frozen-claim fingerprint, status and dates, certified scope, official revision, identity relation, canonical publisher acceptance, product mapping, evidence completeness, outcome, and deterministic decision/history fingerprints. Free-form explanation cannot alter the marketplace consequence.

Each stored assessment includes Unix `assessed_at` and `expires_at`. The eligibility view uses GenLayer's deterministic transaction timestamp and returns true only before expiry for a complete `SUPPORTED_BY_RECORD` assessment whose `publisher_binding` is `ACCEPTED_SELLER_OR_OPERATION`. At the exact expiry boundary it returns false.

## Transaction lifecycle

The client stores the transaction hash and exact intent before polling. A write is successful only after:

1. transaction status is `FINALIZED`;
2. consensus is `MAJORITY_AGREE`;
3. the leader has a successful `return` envelope;
4. authoritative contract readback matches the submitted intent and returned ID or revision.

Unknown receipt shapes, RPC uncertainty, timeouts, and unresolved states retain the journal for restart-safe reconciliation. Known finalized failures clear it. A recovered transaction is reused only for the same contract, wallet, method, and exact intent, preventing duplicate writes.

## Run locally

Prerequisites: Node.js 22+, npm, and a browser wallet that supports Studionet.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

`.env.example` and tracked `.env.production` contain the verified replacement address. Wallet connection always opens a provider selector; the app never silently chooses the first injected provider.

## Tests and verification

```powershell
npm test -- --run
npm run build
npm ls --all
```

Current candidate frontend result: 4 files, 64 tests passed and one opt-in read-only live probe skipped. The focused live probe verifies both receipts and canonical unchanged state without submitting a transaction.

Contract verification uses:

```powershell
wsl.exe -e bash -lc "cd /mnt/e/Genlayer-Projects/OrganicScope && .venv-wsl/bin/python -m pytest tests/direct -q --cache-clear"
wsl.exe -e bash -lc "cd /mnt/e/Genlayer-Projects/OrganicScope && .venv-wsl/bin/genvm-lint check contracts/organic_scope.py"
```

Current candidate contract result: 104 Direct Mode tests passed; lint and validation passed with 8 methods, 6 views, 2 writes, and zero constructor arguments. See [verification evidence](docs/VERIFICATION.md).

## Deployment

- Network: GenLayer Studionet
- Chain ID: `61999`
- RPC: `https://studio.genlayer.com/api`
- Explorer: `https://explorer-studio.genlayer.com`
- Deployment classification: intentionally frozen; no upgrader
- Replacement address: `0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB`
- Deployed-source SHA-256: `9df4a83808a13f968f4039d071ff720dd974146a445328d631e7b441949158b1`

The post-deployment manifest is in [docs/DEPLOYMENT_MANIFEST.json](docs/DEPLOYMENT_MANIFEST.json), and replacement procedures are in [docs/RECOVERY.md](docs/RECOVERY.md).

## Security and trust boundaries

- The contract derives the USDA URL from the canonical NOP ID; callers cannot supply a certificate mirror as authority.
- Public listing URLs reject credentials, fragments, private and loopback IPs, legacy numeric aliases, malformed ports, and Unicode-normalized numeric aliases.
- Frozen fields use identical Unicode whitespace normalization and code-point limits in contract and frontend.
- Model-produced consequential fields are bounded and never truncated into agreement.
- A consensus-bound canonical publisher relation prevents third-party pages from producing a supported signal merely by repeating the claim while treating the two permitted accepted descriptions as consequence-equivalent.
- Complete assessments expire after seven days; incomplete or outage assessments expire immediately, and eligibility fails closed at expiry.
- Wallet providers are explicitly selected and account/network changes are handled.
- No secret, private key, wallet export, backend credential, or placeholder contract address belongs in the repository.

## Known limitations

- A certification record does not prove that a physical item in a buyer's possession came from the certified operation.
- Public pages may change, become inaccessible, or omit necessary scope or publisher-identity details; those cases cannot become `SUPPORTED_BY_RECORD`.
- An outage that prevents validators from agreeing on an `UNRESOLVED` revision may leave the prior assessment stored, but it cannot remain eligible beyond its fixed seven-day expiry.
- Studionet finality latency remains network-dependent; the frontend exposes the transaction hash immediately and waits for finality before authoritative readback.
- The contract is intentionally frozen. A defect requires a new deployment, updated frontend configuration, source-parity proof, live tests, and fresh review.
