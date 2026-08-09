# OrganicScope

OrganicScope is a GenLayer dapp that checks whether an exact public organic product claim is supported by the current USDA Organic INTEGRITY record for a ten-digit NOP operation ID.

It evaluates the relationship between two public records. It does not issue an organic certificate, inspect physical goods, or prove supply-chain custody.

## Verified links

- Live app: [organic-scope.vercel.app](https://organic-scope.vercel.app)
- Studionet contract: [`0x7F6cfDA234C50a96825b80ac886623124C309189`](https://explorer-studio.genlayer.com/address/0x7F6cfDA234C50a96825b80ac886623124C309189)
- [Deployment transaction](https://explorer-studio.genlayer.com/tx/0x41b1e7128586c9234c49e681a632bfd28831d801d1567c34a6c56e1613df424f)
- [Supported registration transaction](https://explorer-studio.genlayer.com/tx/0x145357cb536165d5bd73de99c36ca70c7a94e141df859f0c1ec332a5f84cb7fb)
- [Unchanged reassessment transaction](https://explorer-studio.genlayer.com/tx/0xd18b1d87904167dcdada35c7e702dada58e1f52c3d5e2b4b214e0308483c8621)

## Trust problem

A seller may cite a certificate belonging to another operation, an inactive operation, or a scope that does not cover the advertised product. A marketplace or challenger can also select the wrong record or apply opaque matching rules. None of those parties can submit the verdict directly.

OrganicScope freezes the listing URL, operation ID, seller, product, optional SKU, and exact claim before validators evaluate the public evidence.

## Why GenLayer is essential

Operation identifiers, statuses, and dates are deterministic. The necessary nondeterministic judgment is whether differently worded listing content, operation identity, certified scope, and product descriptions materially support the frozen claim.

Each validator independently renders the product page and the contract-derived USDA profile, extracts the consequential fields, and compares semantic identity and product scope. Consensus controls an on-chain assessment and marketplace-eligibility signal. Missing, conflicting, or incomplete evidence fails closed.

## How it works

1. A seller or marketplace enters the public listing, ten-digit NOP ID, seller, product, optional SKU, and exact organic claim.
2. A user explicitly chooses a wallet provider and submits `register_and_assess`.
3. Validators independently retrieve both public sources and agree on the consequential assessment fields.
4. After `FINALIZED`, successful execution, and authoritative readback, the UI displays the stored outcome and eligibility.
5. Anyone can call `reassess(listing_id)`. Unchanged evidence is a state-preserving no-op; a material or unresolved change appends a revision.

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

Consensus binds the frozen-claim fingerprint, status and dates, certified scope, official revision, identity relation, product mapping, evidence completeness, outcome, and deterministic decision/history fingerprints. Free-form explanation cannot alter the marketplace consequence.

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

`.env.example` contains the verified Studionet contract address. Wallet connection always opens a provider selector; the app never silently chooses the first injected provider.

## Tests and verification

```powershell
npm test -- --run
npm run build
npm ls --all
```

Current frontend result: 4 files, 62 tests passed, with one opt-in read-only live probe skipped. Run that probe with:

```powershell
$env:VITE_LIVE_RECEIPT_PROBE='1'
npm test -- --run src/organicScopeClient.test.ts
```

The live probe performs no write and currently passes 36 tests. Contract verification uses:

```powershell
wsl.exe -e bash -lc "cd /mnt/e/Genlayer-Projects/OrganicScope && .venv-wsl/bin/python -m pytest tests/direct -q --cache-clear"
wsl.exe -e bash -lc "cd /mnt/e/Genlayer-Projects/OrganicScope && .venv-wsl/bin/genvm-lint check contracts/organic_scope.py"
```

Current contract result: 94 Direct Mode tests passed; lint and validation passed with 8 methods, 6 views, 2 writes, and zero constructor arguments. See [verification evidence](docs/VERIFICATION.md).

## Deployment

- Network: GenLayer Studionet
- Chain ID: `61999`
- RPC: `https://studio.genlayer.com/api`
- Explorer: `https://explorer-studio.genlayer.com`
- Classification: intentionally frozen; no upgrader
- Contract source SHA-256: `2d8edfaf0a3b6aa9954e4d215af215b1c7df5817aad01341a9bcca8403156c91`

Decoded `gen_getContractCode` bytes reproduce the source hash above. The final manifest is in [docs/DEPLOYMENT_MANIFEST.json](docs/DEPLOYMENT_MANIFEST.json), and replacement procedures are in [docs/RECOVERY.md](docs/RECOVERY.md).

## Security and trust boundaries

- The contract derives the USDA URL from the canonical NOP ID; callers cannot supply a certificate mirror as authority.
- Public listing URLs reject credentials, fragments, private and loopback IPs, legacy numeric aliases, malformed ports, and Unicode-normalized numeric aliases.
- Frozen fields use identical Unicode whitespace normalization and code-point limits in contract and frontend.
- Model-produced consequential fields are bounded and never truncated into agreement.
- Wallet providers are explicitly selected and account/network changes are handled.
- No secret, private key, wallet export, backend credential, or placeholder contract address belongs in the repository.

## Known limitations

- A certification record does not prove that a physical item in a buyer's possession came from the certified operation.
- Public pages may change, become inaccessible, or omit necessary scope details; those cases cannot become `SUPPORTED_BY_RECORD`.
- Studionet consensus and finality for the verified live writes took roughly 86 seconds internally and about 93–94 seconds at the external polling boundary. The UI is asynchronous and exposes the Explorer transaction immediately.
- The contract is intentionally frozen. A defect requires a new deployment, updated frontend configuration, source-parity proof, live tests, and fresh review.
