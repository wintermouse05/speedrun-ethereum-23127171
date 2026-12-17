# Speedrun Ethereum — 23127171

Six official Scaffold-ETH 2 applications for challenges 0–5, using the current Speedrun Ethereum challenge order (December 2026).

| # | Application | Source |
|---|-------------|--------|
| 0 | Tokenization: ERC-721 minting and transfers | [challenge-0-tokenization](challenge-0-tokenization) |
| 1 | Crowdfunding: deadline, threshold, execution and refunds | [challenge-1-crowdfunding](challenge-1-crowdfunding) |
| 2 | Token Vendor: ERC-20, buy, approve/sell and owner withdrawal | [challenge-2-token-vendor](challenge-2-token-vendor) |
| 3 | Dice Game: predict rolls and withdraw winnings | [challenge-3-dice-game](challenge-3-dice-game) |
| 4 | DEX: constant product swaps, 0.3% fee and LP shares | [challenge-4-dex](challenge-4-dex) |
| 5 | Oracles: whitelist median, staking/slashing and optimistic disputes | [challenge-5-oracles](challenge-5-oracles) |

## Run an application

Requires Node.js >=22.13 and Corepack/Yarn. Each challenge is an independent Yarn workspace.

```bash
cd challenge-2-token-vendor # substitute any challenge directory
corepack yarn install
yarn test
# Separate terminals:
yarn chain
yarn deploy
yarn start
```

For Sepolia: fund a dedicated test wallet, run `yarn generate` or `yarn account:import`, then `yarn deploy --network sepolia`. Set `NEXT_PUBLIC_TARGET_NETWORK=sepolia` for the frontend. `SEPOLIA_RPC_URL` overrides the deployment RPC. The DEX deployment seeds 0.001 test ETH and 5 tokens. Dice Game funding uses 0.02 test ETH plus 0.005 for RiggedRoll.

Original starter code, UI, and grading tests: [scaffold-eth/se-2-challenges](https://github.com/scaffold-eth/se-2-challenges), instantiated with create-eth 2.1.0. Completed contract implementations and deployment/UI changes were prepared with AI assistance. Original MIT license files are retained per challenge.

All 130 official tests pass: 3 + 13 + 13 + 8 + 12 + 81. All six frontends pass `yarn next:check-types`. Re-run all contract suites with `./scripts/test-all.sh`.

Local test logs are in [evidence/tests](evidence/tests). Local tests and public submissions are separate milestones; public deployment and submission status will be recorded with actual URLs and screenshots when available. No private wallet keys are stored in this repository.

Sepolia deployment addresses and creation transactions: [evidence/sepolia-deployments.json](evidence/sepolia-deployments.json). Actual on-chain interactions: [evidence/onchain-interactions.json](evidence/onchain-interactions.json). Submission status and screenshots: [evidence/submissions.json](evidence/submissions.json).

[Latest validated CI run](https://github.com/wintermouse05/speedrun-ethereum-23127171/actions/runs/50056896601) passed all six jobs. All 14 deployed contracts match the compiled runtime bytecode after masking constructor immutables; see [evidence/bytecode-verification.json](evidence/bytecode-verification.json).

The local completion monitor is `speedchallenge-finish.service` (user systemd service, runs for up to six hours while this machine is on). It checks the already submitted Etherscan verification jobs, submits challenges when verified source and live applications are available, and updates the PDF and pushes evidence whenever a challenge review status changes. It stops after all six are accepted. Inspect it with `systemctl --user status speedchallenge-finish` or `journalctl --user -u speedchallenge-finish`. Current external review states are always in `evidence/submissions.json`; passing local tests does not imply an accepted public submission.

## Challenge 4 — mở rộng và video demo

Bổ sung `ProtectedDEX` và giao diện `/protected-dex`: swap có mức nhận tối thiểu, thời hạn giao dịch và báo giá được chốt. [Nghiên cứu AMM và phạm vi bảo vệ](docs/challenge-4-extension.md). [Video demo có phụ đề tiếng Việt](videos/challenge-4/README.md).
