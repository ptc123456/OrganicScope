# OrganicScope verification

## POST_DEPLOY_TEST candidate

- Deployable source commit: `3388e0d2b712111ab6104c5cf29e18e224ee79c7`
- Reviewed code commit: `63a037dc0a473c0d20cccd474efa3acf17bfee36`
- Hash input: UTF-8 bytes emitted by `git show 3388e0d2b712111ab6104c5cf29e18e224ee79c7:contracts/organic_scope.py`
- Contract SHA-256: `2d8edfaf0a3b6aa9954e4d215af215b1c7df5817aad01341a9bcca8403156c91`
- Private candidate specification: `SPECIFICATION.md`
- Specification SHA-256: `b2beef9d6da25ca338d2665837c80302587a27a424d8ff3c66be3d762c82cfb3`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

Anonymous PRE_DEPLOY approval was issued for review commit `f971ae93a43820ca930486a27c81a36b079c82c8`, deployable source commit `3388e0d2b712111ab6104c5cf29e18e224ee79c7`, and the hashes above. The user then confirmed self-deployment of that exact frozen source with the selected wallet.

## POST_DEPLOY_TEST frontend receipt remediation

- The first POST_DEPLOY_TEST review of `ba2e6d5096da5e7e35de43a706aa9238383183ac` found that `genlayer-js` `1.1.8` exposes live consensus as `result_name` and leader execution through `consensus_data.leader_receipt`, while the frontend checked unavailable aliases.
- Code commit `11c93e37ebd8942a72547160e6c0fb4df1ead82b` normalizes both supported consensus-name aliases and requires the successful leader `return` envelope before authoritative readback.
- Conflicting or unknown receipt aliases resolve to an unknown state and retain the transaction journal. A proven finalized consensus or execution failure still clears it.
- Follow-up code commit `63a037dc0a473c0d20cccd474efa3acf17bfee36` validates every non-null consensus alias before agreement is accepted. Recognized-plus-unknown, recognized-plus-non-string, equal recognized, and conflicting recognized alias regressions now prove the fail-closed boundary; `null` remains an absent SDK alias so the real live shape is accepted.
- A sanitized fixture reproduces the real registration receipt shape, including a post-quorum idle validator. The read-only live probe passes the actual finalized registration receipt through the production normalizer and verifies agreement, successful leader return, and listing ID `1` without submitting another write.
- Live probe command: `$env:VITE_LIVE_RECEIPT_PROBE='1'; npm test -- --run src/organicScopeClient.test.ts` — `1` file and `36` tests passed.
- Contract source, specification, deployed address, deployment transaction, registration transaction, reassessment transaction, and authoritative state are unchanged. No redeployment or duplicate write was performed.

## Live Studionet deployment

- Contract: [`0x7F6cfDA234C50a96825b80ac886623124C309189`](https://explorer-studio.genlayer.com/address/0x7F6cfDA234C50a96825b80ac886623124C309189)
- Deployment transaction: [`0x41b1e7128586c9234c49e681a632bfd28831d801d1567c34a6c56e1613df424f`](https://explorer-studio.genlayer.com/tx/0x41b1e7128586c9234c49e681a632bfd28831d801d1567c34a6c56e1613df424f)
- Deployment result: `FINALIZED`, `MAJORITY_AGREE`, leader execution `SUCCESS`; three agree votes and two idle validators after quorum
- Deployment wallet readback: `0x277bF20771129ae224042d23b0311C1AC5a9AC1b`
- Deployed-source parity: `gen_getContractCode` returned base64 source whose decoded UTF-8 bytes hash to `2d8edfaf0a3b6aa9954e4d215af215b1c7df5817aad01341a9bcca8403156c91`, exactly matching the approved contract source
- Initial authoritative readback: `get_total_listings() == 0`

## Live supported registration

- Transaction: [`0x145357cb536165d5bd73de99c36ca70c7a94e141df859f0c1ec332a5f84cb7fb`](https://explorer-studio.genlayer.com/tx/0x145357cb536165d5bd73de99c36ca70c7a94e141df859f0c1ec332a5f84cb7fb)
- Exact input: listing `https://wildlyorganic.com/products/popcorn-oil-butter-alternative`; NOP ID `9092131601`; seller `Wildly Organic`; product `Butter Alternative`; SKU `BALT14`; claim `USDA Certified Organic`
- Evidence endpoints returned HTTP `200` immediately before the write for both the listing and contract-derived USDA profile
- Result: `FINALIZED`, `MAJORITY_AGREE`, leader execution `SUCCESS`; leader returned listing ID `1`; three agree votes and two idle validators after quorum
- Leader processing time: `21470 ms`; RPC receipt `created_at` was `2026-08-09T22:28:32.579712Z`; the first polling observation of `FINALIZED` was `2026-08-09T22:30:05.391Z`, for a measured upper-bound submission-to-finality interval of `92.811288 seconds`
- Authoritative readback: total listings `1`; listing ID `1`; assessment count `1`; current revision `0`; outcome `SUPPORTED_BY_RECORD`; `evidence_complete == true`; `identity_match == MATCH`; `product_mapping == MATCH`; operation and scope status `CERTIFIED`; scope `HANDLING`; marketplace eligibility `true`
- Stored claim fingerprint: `d247c5e1f8d040beccb7321fdcc05f3caf88a3b1e55c724691553ac0f9797de0`
- Stored decision fingerprint: `d97d0c1b1a59f2ddbcdedb78a14d63323a05f12178b22a2859125714ee6fed8e`
- Stored consensus fingerprint: `d631c2a91e154b9fc14388a7dc1e92038a481f490ccd38fb449a2c7cb166119a`

## Live unchanged reassessment

- Transaction: [`0xd18b1d87904167dcdada35c7e702dada58e1f52c3d5e2b4b214e0308483c8621`](https://explorer-studio.genlayer.com/tx/0xd18b1d87904167dcdada35c7e702dada58e1f52c3d5e2b4b214e0308483c8621)
- Result: `FINALIZED`, `MAJORITY_AGREE`, leader execution `SUCCESS`; leader returned prior revision `0`; three agree votes and two idle validators after quorum
- Leader processing time: `21760 ms`; RPC receipt `created_at` was `2026-08-09T22:30:54.285017Z`; the first polling observation of `FINALIZED` was `2026-08-09T22:32:28.053Z`, for a measured upper-bound submission-to-finality interval of `93.767983 seconds`
- Authoritative no-op readback: total listings stayed `1`; assessment count stayed `1`; current revision stayed `0`; all three fingerprints stayed unchanged; marketplace eligibility stayed `true`
- Interpretation: unchanged official evidence completed as the specified state-preserving no-op. The earlier diagnostic 135-second execution failure is not reproduced. The dapp remains asynchronous because Studionet consensus and finality still took about 94 seconds end-to-end even though leader assessment completed in about 22 seconds.

## Reproducible checks

- WSL Direct Mode: `94 passed`
- GenVM lint/validation: passed; `8` methods, `6` view methods, `2` write methods, zero constructor arguments; informational newer-runner notice only
- Frontend tests: `4` files, `62` tests passed and `1` opt-in live probe skipped during the offline suite
- TypeScript/Vite production build: passed; documented non-blocking SDK chunk-size warning only
- Dependency and diff integrity: WSL `pip check`, `npm ls`, and `git diff --check` passed

## Remediation controls

| Boundary | Closure evidence |
| --- | --- |
| Live failure classification | Diagnostic registration `0xa76864349be4c241e5a76437aa79d286e0b2a67fdcac430882ac6f90b24fe0e6` ended `CANCELED` with `max_recovery_cycles_exceeded` and recovery count `3`. Independent Explorer RPC readback returned `get_total_listings() == 0`. It is failed diagnostic evidence, never a successful proof. |
| Frozen claim authority | Registration requires seller/brand, product, optional SKU/variant, and exact organic claim. Contract and frontend share one explicit Unicode whitespace set, including runtime-differing controls such as U+0085, U+001C, and U+FEFF, so journal intent, stored fields, and fingerprints canonicalize identically. |
| Unicode length parity | Contract and frontend both count canonical frozen fields by Unicode code points. Native HTML UTF-16 `maxlength` is absent. Exact-limit and limit-plus-one emoji regressions cover seller `160`, product `240`, SKU `120`, and organic claim `600`. |
| Consensus stability | Each validator independently renders both sources and performs one extraction. Consensus compares only consequential fields and deterministic fingerprints. Consequential strings are rejected rather than truncated and are bounded again after Unicode uppercase expansion. No-write and validator-disagreement regressions cover prefix, date, and case-expansion collisions. |
| Source readiness | The listing keeps no fixed wait. The dynamic USDA profile uses a five-second post-load margin. There is one LLM call per validator and no comparative second LLM. Both live writes reached agreement; leader processing completed in about 22 seconds. |
| History stability | The model no longer chooses `history_relation`. The contract deterministically derives `INITIAL`, `UNCHANGED`, `MATERIAL_CHANGE`, or `AMBIGUOUS` from completeness and the exact decision fingerprint. Unchanged evidence is a successful no-op; changed or incomplete evidence appends. |
| No unbound identity state | Model-emitted title, brand, SKU, claim, operation, certifier, and product-summary strings are discarded by normalization. The only stored listing identity is the caller-frozen claim, and the LLM cannot replace it. |
| Public URL boundary | DNS labels remain explicit ASCII; Unicode numeric aliases, private/loopback/link-local literals, legacy numeric aliases, credentials, forbidden fragments, invalid local suffixes, zero ports, and ports above 65535 fail before nondeterministic execution and leave zero state. |
| NOP/date boundary | Caller and reported NOP IDs require the same exact ten ASCII digits. Calendar normalization rejects invalid dates and refuses fields containing multiple date candidates; malformed leader output cannot write state. |
| Independent judgment | Validators refetch both sources and independently derive all state-changing fields. This is official partial-field matching, not schema-only acceptance of the leader. A well-formed leader answer with a conflicting status, date, scope, revision, identity relation, mapping, or completeness flag is rejected. |
| Transaction intent | The browser journal binds hash, Studionet chain ID, exact contract, wallet, method, and the full frozen-claim/reassessment intent. It is written before polling and exposed immediately through the canonical Explorer transaction route. |
| Registration return binding | Successful registration decodes the new listing ID only from the successful leader receipt and verifies that exact record. Reassessment also binds the leader-returned revision to the exact no-op or one-append state transition. |
| Authoritative readback | Runtime validators require exact listing/assessment schemas, recompute claim/decision/consensus fingerprints, enforce IDs and revision linkage, reject empty or cross-linked history, derive outcome consistency, and require eligibility to match the current assessment before clearing the journal. |
| Finality and recovery | Only irreversible cancellation or finalized failure releases a failed journal. `UNDETERMINED`, leader/validator timeouts, RPC uncertainty, and other unresolved states retain it for later `PENDING` or `FINALIZED` reconciliation. Successful state still requires `FINALIZED`, agreement, leader execution success, and authoritative readback. |
| Wallet lifecycle | Wallet connection opens an explicit provider selector. Account, chain, and disconnect events are handled; the first injected provider is never selected automatically. |

Live deployment, source parity, Explorer transactions, consensus, execution, latency, and authoritative state readback are present above. Anonymous POST_DEPLOY_TEST approval remains outstanding for this exact evidence revision.

## Current failed diagnostic

- Contract: `0x92D2C03dF945f1e0Da67212D771969Fdf08cF4e3`
- Deployment transaction: `0x61d53d6ee1eb427199faca692cfcc8c51e681fb03772f21332ddd14499caa62d`
- Deployment evidence: `FINALIZED`, validator majority agreement, successful execution, correct wallet, deployed-source SHA-256 `ce35726c452c3b81e4a892fda769d1430780ad8447a7b794e47cd94acc0db7cd`, and initial zero-state readback.
- Registration transaction: `0xa76864349be4c241e5a76437aa79d286e0b2a67fdcac430882ac6f90b24fe0e6`
- Registration evidence: leader completed successfully in about 22 seconds, but validator rotations never reached agreement; the transaction exhausted three recovery cycles and ended `CANCELED`.
- Authoritative readback after failure: `get_total_listings() == 0`.

This frozen address is superseded and must not be configured in the frontend or used for another write.

## Older superseded diagnostics

- `0x137135f0eCB08b01eBa583501A52658166988121`: first exact-rich-evidence comparison; assessment became `UNDETERMINED / MAJORITY_DISAGREE`; zero-state readback.
- `0x602bCE68d5168AAaE58644cB885EFCd54621900c`: exact fingerprint comparison; both controlled attempts ended `CANCELED / NO_MAJORITY`; zero-state readback.
- `0x43Ef2E5a2F1Ec0865A8566a9A4A29d7d9C3ba585`: semantic comparative validation successfully registered the supported demo, but unchanged reassessment took about 135 seconds and finalized with execution error; assessment count stayed `1`.

All prior addresses are frozen diagnostic evidence only.
