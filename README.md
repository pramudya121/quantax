<<<<<<< v0/compact-swap-form
# QUANTAX

**QUANTAX** is a non-custodial decentralized exchange (DEX) interface for the QMS Testnet. It brings token swaps, liquidity management, pool discovery, and on-chain portfolio tools together in a responsive web application.

> **Network notice:** QUANTAX is currently configured for **QMS Testnet only**. Use test tokens only. Testnet deployments and market data are not production services, and this software has not been represented as independently audited.

## Features

- **Token swaps** with wallet confirmation, route and price-impact information, and slippage controls.
- **Liquidity management** to add or remove liquidity, including LP-token approval handling.
- **Pool discovery** with pool details and pair views.
- **Portfolio and analytics** views backed by available on-chain data.
- **Wallet connectivity** for injected wallets such as MetaMask, OKX Wallet, Rabby, Bitget Wallet, and Coinbase Wallet. WalletConnect is available when configured.
- **QMS Testnet contract status** and in-app documentation and learning pages.

Availability of data and transactions depends on the selected wallet, the QMS Testnet RPC, and the deployed contracts.

## Network

| Property | Value |
| --- | --- |
| Network | QMS Testnet |
| Chain ID | `19480` |
| Native currency | QMS |
| RPC | [rpc.testnet.qms.finance](https://rpc.testnet.qms.finance) |
| Block explorer | [testnet.qmsscan.io:443](https://testnet.qmsscan.io:443) |

### Deployed contracts

These addresses are configured by the application for QMS Testnet.

| Contract | Address |
| --- | --- |
| Factory | [`0x8705875084c72C0cDC01c1Ac36A807808c8E5850`](https://testnet.qmsscan.io/address/0x8705875084c72C0cDC01c1Ac36A807808c8E5850) |
| Router | [`0x7b277d0387ccDFC395Eae0EFe2321765afAb37c8`](https://testnet.qmsscan.io/address/0x7b277d0387ccDFC395Eae0EFe2321765afAb37c8) |
| Wrapped QMS (WQMS) | [`0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34`](https://testnet.qmsscan.io/address/0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34) |
| UniswapV2 Library | [`0x0177E73214265D1d6f29a273155803Af5Bf47cFa`](https://testnet.qmsscan.io/address/0x0177E73214265D1d6f29a273155803Af5Bf47cFa) |
| Multicall | [`0x05466944d61662225ad19916725975230bb5b2B7`](https://testnet.qmsscan.io/address/0x05466944d61662225ad19916725975230bb5b2B7) |
| MultiPoolFarm | [`0x25E7345084F79efC1b296d0c4a1B664191544bC4`](https://testnet.qmsscan.io/address/0x25E7345084F79efC1b296d0c4a1B664191544bC4) |

| Token | Address |
| --- | --- |
| QTX | `0x1C9FAFD0A5803d51EB2BEb9D54304cAe574734CF` |
| BNB | `0x66E5cbb0325Ab93B42c16592Be91456cc195E427` |
| ETH | `0xD63E956AA7F0c0B203119Ec0876731ABA04aAfCe` |
| MON | `0xA5A90E43Df65AD62E45Edc526A1FD147cdDea6c8` |
| HYPE | `0xcbB2710cd31c8d32a9519004ECd1bF458A43A478` |

## Tech stack

- React 18, TypeScript, and Vite
- wagmi and viem for wallet and EVM interactions
- TanStack Query for asynchronous data and cache management
- Tailwind CSS, shadcn/ui, Radix UI, and Framer Motion
- Vitest and Testing Library for tests

## Getting started

### Requirements

- Node.js 20 or later
- npm
- A compatible EVM wallet for on-chain interactions

### Install and run

```bash
git clone https://github.com/pramudya121/quantax.git
cd quantax
npm ci
npm run dev
```

Vite prints the local development URL after the server starts.

### Environment variables

Create a local `.env.local` file in the project root. Do not commit credentials or private keys.

```dotenv
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
# Optional: enables WalletConnect in addition to injected wallets.
VITE_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id
```

The Supabase values are used by the app's Supabase client and related features. WalletConnect is optional; injected wallets remain available without it. Never expose a wallet private key or server-side secret in a `VITE_` variable, because Vite embeds client-side variables in the browser bundle.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Project structure

```text
src/
├── components/     Shared interface and feature components
├── config/         Chain, contract, wallet, and ABI configuration
├── hooks/          Wallet and on-chain data/transaction hooks
├── integrations/   External service clients
├── lib/            Shared helpers and utilities
└── pages/          Swap, liquidity, pools, analytics, portfolio, and other routes
```

## Security and responsible use

- Review the active network and transaction details in your wallet before confirming.
- Contract addresses and RPC settings are network-specific; verify them against the intended network before use.
- Never share a seed phrase or private key, and never place one in application environment variables.
- QUANTAX is a testnet application. Do not use it to manage real funds or treat displayed estimates as financial advice.

## License

No license has been specified for this repository yet. All rights remain with the respective copyright holders unless a license is added.
=======

>>>>>>> main

