import { describe, expect, it } from 'vitest';
import { QMS_CHAIN_ID, QMS_EXPLORER_URL, QMS_RPC_URL, qmsTestnet } from '@/config/chains';
import { CONTRACTS_BY_CHAIN, getTokenBySymbol, getWrappedNative } from '@/config/contracts';
import { FARMING_CONTRACT } from '@/config/farming';

describe('QMS Testnet deployment configuration', () => {
  it('uses the supplied QMS network identity and endpoints', () => {
    expect(QMS_CHAIN_ID).toBe(19480);
    expect(qmsTestnet.name).toBe('QMS Testnet');
    expect(qmsTestnet.nativeCurrency.symbol).toBe('QMS');
    expect(QMS_RPC_URL).toBe('https://rpc.testnet.qms.finance');
    expect(QMS_EXPLORER_URL).toBe('https://testnet.qmsscan.io:443');
  });

  it('retains WQMS and points AMM infrastructure at the supplied deployments', () => {
    const contracts = CONTRACTS_BY_CHAIN[QMS_CHAIN_ID];
    expect(getWrappedNative(QMS_CHAIN_ID)).toBe('0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34');
    expect(contracts.FACTORY).toBe('0x8705875084c72C0cDC01c1Ac36A807808c8E5850');
    expect(contracts.ROUTER).toBe('0x7b277d0387ccDFC395Eae0EFe2321765afAb37c8');
    expect(contracts.LIBRARY).toBe('0x0177E73214265D1d6f29a273155803Af5Bf47cFa');
    expect(contracts.MULTICALL).toBe('0x05466944d61662225ad19916725975230bb5b2B7');
  });

  it('maps all configured token symbols to the supplied QMS addresses', () => {
    expect(getTokenBySymbol('QTX')?.address).toBe('0x1C9FAFD0A5803d51EB2BEb9D54304cAe574734CF');
    expect(getTokenBySymbol('BNB')?.address).toBe('0x66E5cbb0325Ab93B42c16592Be91456cc195E427');
    expect(getTokenBySymbol('ETH')?.address).toBe('0xD63E956AA7F0c0B203119Ec0876731ABA04aAfCe');
    expect(getTokenBySymbol('MON')?.address).toBe('0xA5A90E43Df65AD62E45Edc526A1FD147cdDea6c8');
    expect(getTokenBySymbol('HYPE')?.address).toBe('0xcbB2710cd31c8d32a9519004ECd1bF458A43A478');
  });

  it('routes farming reads and transactions to the supplied MultiPoolFarm deployment', () => {
    expect(FARMING_CONTRACT).toBe('0x25E7345084F79efC1b296d0c4a1B664191544bC4');
  });
});