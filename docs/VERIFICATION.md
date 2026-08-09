# OrganicScope verification

## PRE_DEPLOY remediation candidate

- Deployable source commit: `3388e0d2b712111ab6104c5cf29e18e224ee79c7`
- Reviewed code commit: `3388e0d2b712111ab6104c5cf29e18e224ee79c7`
- Hash input: UTF-8 bytes emitted by `git show 3388e0d2b712111ab6104c5cf29e18e224ee79c7:contracts/organic_scope.py`
- Contract SHA-256: `2d8edfaf0a3b6aa9954e4d215af215b1c7df5817aad01341a9bcca8403156c91`
- Private candidate specification: `SPECIFICATION.md`
- Specification SHA-256: `b2beef9d6da25ca338d2665837c80302587a27a424d8ff3c66be3d762c82cfb3`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

This package requires fresh exact-revision PRE_DEPLOY approval and a fresh user confirmation before replacement deployment. Earlier approvals do not transfer.

## Reproducible checks

- WSL Direct Mode: `94 passed`
- GenVM lint/validation: passed; `8` methods, `6` view methods, `2` write methods, zero constructor arguments; informational newer-runner notice only
- Frontend tests: `4` files, `52` tests passed
- TypeScript/Vite production build: passed; documented non-blocking SDK chunk-size warning only
- Dependency and diff integrity: WSL `pip check`, `npm ls`, and `git diff --check` passed

## Remediation controls

| Boundary | Closure evidence |
| --- | --- |
| Live failure classification | Diagnostic registration `0xa76864349be4c241e5a76437aa79d286e0b2a67fdcac430882ac6f90b24fe0e6` ended `CANCELED` with `max_recovery_cycles_exceeded` and recovery count `3`. Independent Explorer RPC readback returned `get_total_listings() == 0`. It is failed diagnostic evidence, never a successful proof. |
| Frozen claim authority | Registration requires seller/brand, product, optional SKU/variant, and exact organic claim. Contract and frontend share one explicit Unicode whitespace set, including runtime-differing controls such as U+0085, U+001C, and U+FEFF, so journal intent, stored fields, and fingerprints canonicalize identically. |
| Unicode length parity | Contract and frontend both count canonical frozen fields by Unicode code points. Native HTML UTF-16 `maxlength` is absent. Exact-limit and limit-plus-one emoji regressions cover seller `160`, product `240`, SKU `120`, and organic claim `600`. |
| Consensus stability | Each validator independently renders both sources and performs one extraction. Consensus compares only consequential fields and deterministic fingerprints. Consequential strings are rejected rather than truncated and are bounded again after Unicode uppercase expansion. No-write and validator-disagreement regressions cover prefix, date, and case-expansion collisions. |
| Source readiness | The listing keeps no fixed wait. The dynamic USDA profile restores a five-second post-load margin that previously rendered successfully. There is still only one LLM call per validator and no comparative second LLM. Live latency and agreement remain POST_DEPLOY_TEST requirements. |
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

Contract address, replacement deployment transaction, Explorer proof, live consensus, live latency, and replacement-state readback are intentionally absent until POST_DEPLOY_TEST.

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
