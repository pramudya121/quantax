import { useState } from 'react';
import { Check, Code, Copy, ExternalLink, Info } from 'lucide-react';
import { CONTRACTS } from '@/config/contracts';
import { FARMING_CONTRACT } from '@/config/farming';
import { cn } from '@/lib/utils';

const EXPLORER = 'https://testnet.qmsscan.io/address/';

type ContractDoc = {
  name: string;
  address: string;
  description: string;
  reads?: string[];
  writes?: string[];
  events?: string[];
};

const coreContracts: ContractDoc[] = [
  {
    name: 'UniswapV2Router02',
    address: CONTRACTS.ROUTER,
    description: 'Entry point for swaps and liquidity. Handles slippage limits, deadlines and multi-hop paths.',
    reads: ['factory()', 'WETH()', 'quote()', 'getAmountOut()', 'getAmountIn()', 'getAmountsOut()', 'getAmountsIn()'],
    writes: [
      'swapExactTokensForTokens', 'swapTokensForExactTokens',
      'swapExactETHForTokens', 'swapETHForExactTokens',
      'swapExactTokensForETH', 'swapTokensForExactETH',
      'swapExactTokensForTokensSupportingFeeOnTransferTokens',
      'swapExactETHForTokensSupportingFeeOnTransferTokens',
      'swapExactTokensForETHSupportingFeeOnTransferTokens',
      'addLiquidity', 'addLiquidityETH',
      'removeLiquidity', 'removeLiquidityETH',
      'removeLiquidityWithPermit', 'removeLiquidityETHWithPermit',
      'removeLiquidityETHSupportingFeeOnTransferTokens',
      'removeLiquidityETHWithPermitSupportingFeeOnTransferTokens',
    ],
  },
  {
    name: 'WETH9 (WQMS)',
    address: CONTRACTS.WETH,
    description: 'Wrapped QMS. Lets native QMS trade as an ERC-20. Swapping QMS to WQMS on the Swap page calls deposit / withdraw directly at a 1:1 rate with no fee.',
    reads: ['name()', 'symbol()', 'decimals()', 'totalSupply()', 'balanceOf()', 'allowance()'],
    writes: ['deposit()', 'withdraw()', 'transfer()', 'transferFrom()', 'approve()'],
    events: ['Deposit', 'Withdrawal', 'Transfer', 'Approval'],
  },
  {
    name: 'UniswapV2Factory',
    address: CONTRACTS.FACTORY,
    description: 'Creates and indexes trading pairs. Each pair is its own contract that holds reserves and mints LP tokens.',
    reads: ['getPair()', 'allPairs()', 'allPairsLength()', 'feeTo()', 'feeToSetter()'],
    writes: ['createPair()', 'setFeeTo()', 'setFeeToSetter()'],
    events: ['PairCreated'],
  },
  {
    name: 'UniswapV2Library',
    address: CONTRACTS.LIBRARY,
    description: 'Pure AMM math helpers used by the router: pair ordering, reserves and price calculations.',
  },
  {
    name: 'Multicall',
    address: CONTRACTS.MULTICALL,
    description: 'Batches many read calls into one RPC request for faster balance and reserve loading.',
  },
  {
    name: 'MultiPoolFarm',
    address: FARMING_CONTRACT,
    description: 'Stake LP tokens across multiple pools to earn rewards.',
  },
];

const tokenContracts: ContractDoc[] = [
  { name: 'QTX', address: CONTRACTS.QTX, description: 'QuantaX token' },
  { name: 'BNB', address: CONTRACTS.BNB, description: 'Configured BNB token' },
  { name: 'ETH', address: CONTRACTS.ETH, description: 'Configured ETH token' },
  { name: 'MON', address: CONTRACTS.MON, description: 'Configured MON token' },
  { name: 'HYPE', address: CONTRACTS.HYPE, description: 'Configured HYPE token' },
];

function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="flex items-center gap-2 min-w-0">
      <code className="text-xs bg-muted px-2 py-1 rounded font-mono truncate">{address}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Address copied' : 'Copy address'}
        className="p-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
      <a
        href={`${EXPLORER}${address}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View on explorer"
        className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground transition-colors shrink-0"
      >
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}

function FnGroup({ label, items, tone }: { label: string; items: string[]; tone: 'read' | 'write' | 'event' }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((fn) => (
          <code
            key={fn}
            className={cn(
              'text-xs font-mono px-2 py-0.5 rounded border',
              tone === 'write' && 'border-primary/30 bg-primary/10 text-primary',
              tone === 'read' && 'border-border bg-muted text-foreground',
              tone === 'event' && 'border-success/30 bg-success/10 text-success',
            )}
          >
            {fn}
          </code>
        ))}
      </div>
    </div>
  );
}

function ContractCard({ c }: { c: ContractDoc }) {
  const hasFns = c.reads || c.writes || c.events;
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Code className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm">{c.name}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed text-pretty">{c.description}</p>
          </div>
        </div>
        <CopyAddress address={c.address} />
      </div>
      {hasFns && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          {c.reads && <FnGroup label="Read" items={c.reads} tone="read" />}
          {c.writes && <FnGroup label="Write" items={c.writes} tone="write" />}
          {c.events && <FnGroup label="Events" items={c.events} tone="event" />}
        </div>
      )}
    </div>
  );
}

export function SmartContractsSection() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Smart Contracts</h1>
        <p className="text-muted-foreground leading-relaxed">
          All contracts are deployed on QMS Testnet (Chain ID: 19480). Addresses here are read from the app config,
          so they always match what the interface uses.
        </p>
      </div>

      <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <p className="text-sm text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground">Wrap and unwrap via Swap.</span> Pick QMS and WQMS as the
          pair in the swap form. QMS to WQMS calls <code className="font-mono text-foreground">deposit()</code> and
          WQMS to QMS calls <code className="font-mono text-foreground">withdraw()</code>. There is no router hop,
          no slippage and no fee, only gas.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Core protocol</h2>
        {coreContracts.map((c) => (
          <ContractCard key={c.name} c={c} />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Token contracts</h2>
        {tokenContracts.map((c) => (
          <ContractCard key={c.name} c={c} />
        ))}
      </section>
    </div>
  );
}
