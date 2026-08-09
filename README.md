# OrganicScope

OrganicScope is a GenLayer Intelligent Contract and frontend for one narrow question: does an exact public organic product-listing claim have support in the current USDA Organic INTEGRITY operation record identified by a ten-digit NOP ID?

It is an evidence relationship assessment, not an organic certificate. It does not certify physical goods, inspect a supply chain, replace a certifying agent, or claim that an item in a buyer's hands came from the certified operation.

## Current release state

The source, contract, frontend, tests, and Studionet integration surface are implemented locally. An earlier diagnostic deployment reached finality, but its first assessment ended `MAJORITY_DISAGREE` and wrote no listing; it is not the current release contract. A replacement address is intentionally not configured until the corrected revision passes review and deployment. Until `VITE_CONTRACT_ADDRESS` is set to that real replacement address, the frontend stays in an honest pre-deployment state and disables reads and writes.

The required network is GenLayer Studionet:

- RPC: `https://studio.genlayer.com/api`
- Chain ID: `61999` (`0xf22f`)
- Explorer: [explorer-studio.genlayer.com](https://explorer-studio.genlayer.com)

## Contract surface

`contracts/organic_scope.py` exposes:

- `register_and_assess(listing_url, nop_id)`
- `reassess(listing_id)`
- `get_total_listings()`
- `get_listing(listing_id)`
- `get_assessment_count(listing_id)`
- `get_assessment(listing_id, revision_index)`
- `get_current_assessment(listing_id)`
- `get_marketplace_eligibility(listing_id)`

The contract derives the official USDA profile URL from the NOP ID. It renders both the listing and USDA profile inside nondeterministic execution, extracts bounded structured facts, and stores full listing and USDA evidence hashes. Validators independently perform the same assessment and use GenLayer's Comparative Equivalence Principle: decision fields, normalized dates, and the relation to the previous accepted identity must match exactly; identity evidence must not contradict; equivalent free-form wording may differ. Storage writes happen only after consensus. Prose-only reassessments are rejected, material identity changes append, and ambiguous historical comparisons append an `UNRESOLVED` safety record.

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
.venv\Scripts\pytest.exe tests\direct -v
```

On Windows, the current Direct Mode runner has a temporary-stdin cleanup defect; the same tests are run in a Linux/WSL Python 3.12+ environment for authoritative local evidence.

## Frontend configuration after deployment

After a real contract is deployed to Studionet and its address is read back from the finalized deployment receipt, set `VITE_CONTRACT_ADDRESS` in the deployment environment. Do not put a placeholder or caller-supplied address in production configuration. The dapp enumerates EIP-6963 and legacy providers, shows a provider selector, and requests accounts only after the user chooses one. It handles account, chain, and provider-disconnect events and exposes wallet switching, Studionet recovery, and disconnect controls.

Each write records its transaction hash in browser storage before waiting. A later attempt reconciles that hash to a terminal result before permitting another write. The UI reports signing, submission, consensus, finalization, and authoritative readback as separate phases; it does not present a write as successful before readback.

## Deployment and recovery

OrganicScope is intentionally frozen. It has no upgrader, so a post-deployment defect requires a new contract address and a fresh review. The secret-free draft manifest is in `docs/DEPLOYMENT_MANIFEST.template.json`; the two reset procedures are in `docs/RECOVERY.md`.

## Evidence boundary

The reference demo pair used for local mocks and UI copy is:

- Listing: [Wildly Organic Butter Alternative](https://wildlyorganic.com/products/popcorn-oil-butter-alternative)
- USDA NOP ID: `9092131601`
- Official profile: [USDA Organic INTEGRITY operation record](https://organic.ams.usda.gov/Integrity/CP/OPP?nopid=9092131601)

The contract never accepts a seller-provided certificate mirror as authoritative evidence. Missing, stale-looking, conflicting, inaccessible, or materially truncated evidence cannot produce `SUPPORTED_BY_RECORD`.

## Not yet claimed

No Studionet deployment, GitHub push, Vercel deployment, or public release is claimed by this repository until the required account/wallet/team identity checks, live evidence, and PRE_DEPLOY / POST_DEPLOY_TEST / POST_GITHUB_VERCEL_FINAL anonymous co-review checkpoints are complete.
