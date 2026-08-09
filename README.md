# OrganicScope

OrganicScope is a GenLayer Intelligent Contract and frontend for one narrow question: does an exact public organic product-listing claim have support in the current USDA Organic INTEGRITY operation record identified by a ten-digit NOP ID?

It is an evidence relationship assessment, not an organic certificate. It does not certify physical goods, inspect a supply chain, replace a certifying agent, or claim that an item in a buyer's hands came from the certified operation.

## Current release state

The source, contract, frontend, tests, and Studionet integration surface are implemented locally. The latest frozen diagnostic deployment proved a supported live assessment, but an unchanged reassessment took about 135 seconds and finalized with an execution error. That address is not a release contract. This performance-remediation revision removes an extra comparator LLM call, cuts fixed browser waits, and makes unchanged reassessment a successful no-op. A replacement address is intentionally not configured until the corrected revision passes review and deployment.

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

The contract derives the official USDA profile URL from the NOP ID. It renders both the listing and USDA profile inside nondeterministic execution, extracts bounded structured facts, and stores full listing and USDA evidence hashes. Each validator independently performs the assessment once. A deterministic projection then requires exact consequence/status/date/history agreement and field-length-aware title, brand, SKU, organic-claim, operation, scope, and certifier identity agreement without running a second comparator LLM. Case and whitespace are normalized; material punctuation such as `%` and SKU separators is preserved. Free-form supporting prose may differ. Storage writes happen only after consensus. Prose-only reassessments return the existing revision as a successful no-op, material identity changes append, and ambiguous historical comparisons append an `UNRESOLVED` safety record.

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

Each write records its transaction hash in browser storage before waiting and immediately exposes an Explorer link. A later attempt reconciles that hash to a terminal result before permitting another write. A recovered result is reused only for the exact saved method and listing/NOP intent; a different request must be retried after recovery. Terminal canceled, undetermined, and validator/leader-timeout transactions clear the journal, while unresolved RPC/finality states retain it. The user may leave while consensus continues. The UI reports signing, submission, consensus, finalization, and authoritative readback as separate phases, and distinguishes an appended reassessment from a successful unchanged no-op; it never presents a write as successful before readback.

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
