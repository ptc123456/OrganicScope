# OrganicScope recovery runbook

OrganicScope is intentionally frozen and has no upgrader. A defect requires a new Studionet deployment and a fresh review for the new address.

## Studio/local UI reset while chain state remains

1. Confirm the network is Studionet and reconnect the user-selected wallet.
2. Set the real deployed address from the finalized manifest in the local `VITE_CONTRACT_ADDRESS` environment.
3. Import or open the contract by address in Studio and load the exact source from the recorded commit.
4. Read `get_total_listings`, `get_listing`, `get_current_assessment`, and `get_marketplace_eligibility` to verify the existing state.
5. Do not create a replacement contract or overwrite the address merely because local browser data was reset.

## Studionet/network state reset

1. Treat the old address and state as unavailable; do not claim that they survived the reset.
2. Deploy the exact recorded source commit with the recorded constructor arguments and the same frozen classification.
3. Require `FINALIZED`, successful execution, Explorer readback, and the complete live smoke-test matrix before wiring the new address.
4. Update the frontend environment, verification document, manifest, Explorer link, and any public deployment references to the new address.
5. Obtain a fresh independent review for the new exact revision and evidence package. Never carry approval from the old address forward.
