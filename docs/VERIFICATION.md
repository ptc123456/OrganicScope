# OrganicScope verification

## Release identity

- Release code commit: `63a037dc0a473c0d20cccd474efa3acf17bfee36`
- Contract source commit: `3388e0d2b712111ab6104c5cf29e18e224ee79c7`
- Contract source SHA-256: `2d8edfaf0a3b6aa9954e4d215af215b1c7df5817aad01341a9bcca8403156c91`
- Network: Studionet, chain ID `61999`
- Contract: [`0x7F6cfDA234C50a96825b80ac886623124C309189`](https://explorer-studio.genlayer.com/address/0x7F6cfDA234C50a96825b80ac886623124C309189)
- Live web: [https://organic-scope.vercel.app](https://organic-scope.vercel.app)
- Classification: `INTENTIONALLY_FROZEN`; upgrader: none

## Deployment proof

| Action | Transaction | Final result | Authoritative readback |
| --- | --- | --- | --- |
| Deploy | [`0x41b1…424f`](https://explorer-studio.genlayer.com/tx/0x41b1e7128586c9234c49e681a632bfd28831d801d1567c34a6c56e1613df424f) | `FINALIZED`, `MAJORITY_AGREE`, leader `SUCCESS` | Initial `get_total_listings() == 0` |
| Register supported demo | [`0x1453…b7fb`](https://explorer-studio.genlayer.com/tx/0x145357cb536165d5bd73de99c36ca70c7a94e141df859f0c1ec332a5f84cb7fb) | `FINALIZED`, `MAJORITY_AGREE`, leader returned listing `1` | One listing, one assessment, revision `0`, `SUPPORTED_BY_RECORD`, eligibility `true` |
| Reassess unchanged evidence | [`0xd18b…8621`](https://explorer-studio.genlayer.com/tx/0xd18b1d87904167dcdada35c7e702dada58e1f52c3d5e2b4b214e0308483c8621) | `FINALIZED`, `MAJORITY_AGREE`, leader returned revision `0` | Assessment count remained `1`; fingerprints and eligibility unchanged |

The deployment sender is `0x277bF20771129ae224042d23b0311C1AC5a9AC1b`. `gen_getContractCode` returned base64 source whose decoded bytes reproduce the contract source hash above.

## Verified demo state

- Listing: `https://wildlyorganic.com/products/popcorn-oil-butter-alternative`
- USDA profile: `https://organic.ams.usda.gov/Integrity/CP/OPP?nopid=9092131601`
- Frozen seller/product/SKU/claim: `Wildly Organic` / `Butter Alternative` / `BALT14` / `USDA Certified Organic`
- Claim fingerprint: `d247c5e1f8d040beccb7321fdcc05f3caf88a3b1e55c724691553ac0f9797de0`
- Decision fingerprint: `d97d0c1b1a59f2ddbcdedb78a14d63323a05f12178b22a2859125714ee6fed8e`
- Consensus fingerprint: `d631c2a91e154b9fc14388a7dc1e92038a481f490ccd38fb449a2c7cb166119a`
- Operation and scope status: `CERTIFIED`; scope: `HANDLING`
- Identity and product mapping: `MATCH`

## Reproducible checks

| Check | Command | Result |
| --- | --- | --- |
| Frontend unit tests | `npm test -- --run` | 4 files, 62 passed, 1 opt-in live probe skipped |
| Read-only live receipt probe | `$env:VITE_LIVE_RECEIPT_PROBE='1'; npm test -- --run src/organicScopeClient.test.ts` | 1 file, 36 passed; no write submitted |
| Production build | `npm run build` | Passed; non-blocking SDK chunk-size warning |
| Dependency integrity | `npm ls --all` | Passed; unmet entries are optional dependencies |
| Contract Direct Mode | `.venv-wsl/bin/python -m pytest tests/direct -q --cache-clear` | 94 passed |
| Contract lint/validation | `.venv-wsl/bin/genvm-lint check contracts/organic_scope.py` | Passed; 8 methods, 6 views, 2 writes, zero constructor arguments |
| Python dependencies | `.venv-wsl/bin/python -m pip check` | No broken requirements |

## Transaction safety

- The browser journal binds chain, contract, wallet, method, and exact registration or reassessment intent.
- Real `genlayer-js` `1.1.8` receipt fields and successful leader return envelopes are normalized defensively.
- Unknown, invalid, or conflicting receipt aliases retain the journal; proven terminal failures clear it.
- Authoritative readback checks exact schemas, fingerprints, IDs, revision linkage, history, and eligibility before success clears the journal.

## Latency evidence

- Registration leader processing: `21470 ms`; receipt-internal finality about `85.591 s`; first external finalized observation at `92.811288 s`.
- Reassessment leader processing: `21760 ms`; receipt-internal finality about `86.729 s`; first external finalized observation at `93.767983 s`.

The frontend exposes the transaction hash immediately and allows later reconciliation rather than requiring the user to keep the page open.

## Known limitations

- Historical external poll timestamps are observational upper bounds, not chain-attested timestamps.
- The product assesses public evidence alignment, not physical product provenance or a new USDA certification.
- The frozen contract requires replacement rather than in-place upgrade if a defect is discovered.
