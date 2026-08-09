# OrganicScope verification

## PRE_DEPLOY revision

- Deployable source commit: `1e25b22fe655e528ff0e421d29ccf8d7df9a830c`
- Reviewed code commit: `d4f3ab3543b4b6d1dfa1af7104285839976f4b16`
- Hash input: UTF-8 bytes emitted by `git show 1e25b22fe655e528ff0e421d29ccf8d7df9a830c:contracts/organic_scope.py`
- SHA-256: `df5be1c7ebafce19fdf1eb8cb39203dd7ac6705ebfc83fc6cbb81d017fa904ee`
- Private approved specification: `SPECIFICATION.md`
- Specification SHA-256: `aa2d91235fadae9ddab5ef2321be2b06f20b9981fe2c8e46d1a207eba392a597`
- Network: Studionet, chain ID `61999`
- Deployment classification: `INTENTIONALLY_FROZEN`; upgrader: none
- Selected self-deployment wallet: `0x277bf20771129ae224042d23b0311c1ac5a9ac1b`

The user confirmed on 2026-08-09 that the frozen decision is understood, defects require a new address, and only the user will sign the Studionet deployment.

## Reproducible checks

- `PYTHONUTF8=1 .venv-wsl/bin/gltest tests/direct/ -q` → 25 passed.
- `PYTHONUTF8=1 .venv-wsl/bin/genvm-lint check contracts/organic_scope.py --json` → lint passed 3; validation passed; 8 methods, 6 views, 2 writes, no constructor arguments; informational I200 only.
- `npm test -- --run` → 3 files and 12 tests passed.
- `npm run build` → TypeScript and Vite build passed; non-blocking SDK chunk-size warning only.

## PRE_DEPLOY reviewer closure

| Reviewer blocker | Closure evidence |
| --- | --- |
| Frozen decision | Confirmation above, manifest, and `docs/RECOVERY.md`. |
| Deployment authorization | User-selected wallet and self-deployment confirmation above. |
| Recovery manifest/runbooks | `docs/DEPLOYMENT_MANIFEST.template.json` and both reset procedures in `docs/RECOVERY.md`. |
| Source-hash ambiguity | Exact Git object input, command, and digest above. |
| Restart-safe writes | `src/organicScopeClient.ts` persists the hash and method-specific readback intent before waiting, reconciles it before retry, and clears it only after authoritative readback. Malformed persistence blocks new writes. Tests cover unresolved finality, terminal failure, restart recovery, transient readback failure, successful readback, and malformed state in `src/transactionJournal.test.ts`. |
| Wallet lifecycle | `src/App.tsx` handles account, chain, and disconnect events and exposes switch/disconnect recovery; event tests are in `src/walletProviders.test.ts`. |
| Public URL boundary | `contracts/organic_scope.py` uses the standard `ipaddress` parser and rejects non-global IPv4/IPv6 literals, reserved local hostnames, credentials, malformed ports, and invalid hostname syntax; direct tests cover the rejection matrix. |

Contract address, deployment transaction, Explorer transaction, live readback, and live web evidence remain intentionally empty until POST_DEPLOY_TEST.
