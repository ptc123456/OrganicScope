# OrganicScope

OrganicScope is a GenLayer Intelligent Contract and frontend for one narrow question: does an exact public organic product-listing claim have support in the current USDA Organic INTEGRITY operation record identified by a ten-digit NOP ID?

It is an evidence relationship assessment, not an organic certificate. It does not certify physical goods, inspect a supply chain, replace a certifying agent, or claim that an item in a buyer's hands came from the certified operation.

## Current release state

The source, contract, frontend, tests, and Studionet integration surface are implemented locally. A frozen diagnostic deployment reached a fast leader result but its first registration exhausted recovery cycles because exact model-generated identity wording was too unstable for heterogeneous validators; no state was written. This remediation freezes the caller-declared claim deterministically, compares only independently derived consequence fields, restores a reliable USDA render margin, and keeps one LLM call per validator. A replacement address is intentionally not configured until the corrected revision passes review and deployment.

The required network is GenLayer Studionet:

- RPC: `https://studio.genlayer.com/api`
- Chain ID: `61999` (`0xf22f`)
- Explorer: [explorer-studio.genlayer.com](https://explorer-studio.genlayer.com)

## Contract surface

`contracts/organic_scope.py` exposes:

- `register_and_assess(listing_url, nop_id, seller_name, product_name, sku_variant, organic_claim)`
- `reassess(listing_id)`
- `get_total_listings()`
- `get_listing(listing_id)`
- `get_assessment_count(listing_id)`
- `get_assessment(listing_id, revision_index)`
- `get_current_assessment(listing_id)`
- `get_marketplace_eligibility(listing_id)`

The caller freezes a seller/brand, product, optional SKU/variant, and exact organic claim. Those values are untrusted assertions, not evidence. Contract and frontend share one explicit Unicode whitespace boundary, collapse it to ASCII spaces, preserve all other characters and material punctuation, and bind the complete canonical claim to a deterministic fingerprint. The contract derives the official USDA profile URL from the NOP ID and independently renders both sources on every validator.

Each validator performs one structured assessment. Consensus binds the claim fingerprint, status and dates, relevant scope, official revision, identity relation, product mapping, completeness, outcome, and deterministic decision/history fingerprints. Consequential model fields are bounded without truncation and checked again after Unicode uppercase conversion; a wrong reported NOP ID, overlength or expanded value, or conflicting multi-date field aborts before any write. Free-form explanation and extra model wording cannot alter the frozen claim or marketplace consequence. Unchanged decision evidence is a successful no-op; changed complete decisions append; incomplete current evidence appends an `UNRESOLVED` record.

Outcomes are `SUPPORTED_BY_RECORD`, `OPERATION_IDENTITY_MISMATCH`, `STATUS_INVALID`, `SCOPE_OR_PRODUCT_MISMATCH`, `PRODUCT_MAPPING_AMBIGUOUS`, and `UNRESOLVED`. Marketplace eligibility is true only for the current `SUPPORTED_BY_RECORD` assessment.

## Local development

```powershell
npm install
npm run dev
```

For the frontend build and unit tests:

```powershell
npm run build
npm test -- --run
```

For the contract linter and direct-mode tests, Python 3.12+ is required:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.venv\Scripts\genvm-lint.exe check contracts\organic_scope.py
wsl.exe -e bash -lc "cd /mnt/e/Genlayer-Projects/OrganicScope && .venv-wsl/bin/python -m pytest tests/direct -q --cache-clear"
```

On Windows, the current Direct Mode runner has a temporary-stdin cleanup defect; the same tests are run in a Linux/WSL Python 3.12+ environment for authoritative local evidence.

## Frontend configuration after deployment

After a real contract is deployed to Studionet and its address is read back from the finalized deployment receipt, set `VITE_CONTRACT_ADDRESS` in the deployment environment. Do not put a placeholder or caller-supplied address in production configuration. The dapp enumerates EIP-6963 and legacy providers, shows a provider selector, and requests accounts only after the user chooses one. It handles account, chain, and provider-disconnect events and exposes wallet switching, Studionet recovery, and disconnect controls.

Each write records its transaction hash in browser storage before waiting and immediately exposes an Explorer link. The journal binds chain, contract, wallet, method, and the complete frozen-claim or reassessment intent. A recovered result is reused only for that exact intent; a different request must be retried after recovery. Only irreversible cancellation or a finalized failure releases a failed journal. `UNDETERMINED`, leader/validator timeouts, and RPC/finality uncertainty retain the hash for later reconciliation. The user may leave while consensus continues.

The UI reports signing, submission, consensus, finalization, and authoritative readback as separate phases. Frozen-field limits use code-point counts after the shared whitespace normalization; native UTF-16 `maxlength` is deliberately absent so contract-valid emoji and other non-BMP values work through their exact limits. Readback validates exact schemas, recomputes claim/decision/consensus fingerprints, verifies listing and revision linkage, checks the leader-returned ID or revision against state, and requires eligibility to match the current outcome. It distinguishes an appended reassessment from a successful unchanged no-op and never presents malformed or cross-linked state as success.

## Deployment and recovery

OrganicScope is intentionally frozen. It has no upgrader, so a post-deployment defect requires a new contract address and a fresh review. The secret-free draft manifest is in `docs/DEPLOYMENT_MANIFEST.template.json`; the two reset procedures are in `docs/RECOVERY.md`.

## Evidence boundary

The reference demo pair used for local mocks and UI copy is:

- Listing: [Wildly Organic Butter Alternative](https://wildlyorganic.com/products/popcorn-oil-butter-alternative)
- USDA NOP ID: `9092131601`
- Frozen seller/product/SKU/claim: `Wildly Organic` / `Butter Alternative` / `BALT14` / `USDA Certified Organic`
- Official profile: [USDA Organic INTEGRITY operation record](https://organic.ams.usda.gov/Integrity/CP/OPP?nopid=9092131601)

The contract never accepts a seller-provided certificate mirror as authoritative evidence. Missing, stale-looking, conflicting, inaccessible, or materially truncated evidence cannot produce `SUPPORTED_BY_RECORD`.

## Not yet claimed

No replacement Studionet release deployment, GitHub push, Vercel deployment, or public release is claimed by this repository until the required account/wallet/team identity checks, live evidence, and PRE_DEPLOY / POST_DEPLOY_TEST / POST_GITHUB_VERCEL_FINAL anonymous co-review checkpoints are complete. Earlier addresses and transactions are diagnostic evidence only.
