# Architecture rules

- Keep chain identity and RPC/explorer endpoints in `src/config/chains.ts`, and deployment addresses in `src/config/contracts.ts` or `src/config/farming.ts`; consumers must import these shared sources so wallet, data, and transaction paths stay aligned.