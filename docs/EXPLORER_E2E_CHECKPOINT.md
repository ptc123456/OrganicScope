# Explorer E2E checkpoint — 2026-08-27

Exact production URL: `https://organic-scope.vercel.app`

Assisted E2E operator split: Codex controlled the visible Chrome UI and performed the test actions under the user's explicit instruction. The user reviewed the wallet prompts and alone approved/signed every OKX Wallet transaction using `0x896Ef52d620eA3CCdA34B4E72a8E197974e4e39E`. This assisted run is labeled accurately and is not represented as user-only browser operation.

Verified writes:

- Reassessment transaction `0x208a8eab3205fce69e133a8ed6e516000629c9b8922bfeea693e24822086ea14` finalized successfully and returned revision `2` for listing `1`. Authoritative readback showed `SUPPORTED_BY_RECORD`, eligible `true`, `UNCHANGED`, and the unchanged decision fingerprint.
- Registration transaction `0x54d10132d2edc51b37f3dc0583dcf890d0c8c328989cb8516a579f1d9c019a5c` finalized successfully and returned listing `2`. Explorer verified the expected actor, contract, `register_and_assess` method, `SUCCESS`, and return value `2`.
- After a browser reload and automatic wallet disconnect, listing `2` remained publicly readable without a wallet at revision `0`, `SUPPORTED_BY_RECORD`, eligible `true`, publisher binding `ACCEPTED_SELLER_OR_OPERATION`, and history relation `INITIAL`.

Verified negative path: a one-character seller name failed client validation before any wallet request or transaction.

Observed repair batch:

- The user explicitly granted a narrow Explorer wallet-baseline exception with: “Nhớ tí test xong sửa cái logo metamask đi nhé”, and later visually accepted the result with: “logo đúng rồi”. The exception covers only replacing the generic `W` shown when legacy MetaMask discovery lacks an announced icon. Provider discovery, supported wallets, provider selection, account requests, lifecycle handling, and transaction behavior remain frozen and unchanged.
- The local fallback uses MetaMask's official `app/images/icon-128.png` pinned to repository commit `f975c3d4a0d9c592d8b6afb8630bb399de7db505`, SHA-256 `c4109bad8ffb5d71769c000584d747196fc66925060e499bcc6f0ffabfd89832`.
- The opt-in live probe must be rebound to the now-current append-only state: two listings and three revisions for listing `1`.
