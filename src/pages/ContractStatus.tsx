import { SEO } from '@/components/seo/SEO';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Clock, ExternalLink, Copy, FileCode, RefreshCw, AlertTriangle } from 'lucide-react';
import { useContractHealth } from '@/hooks/useContractHealth';
import {
  CONTRACTS_BY_CHAIN,
  TOKEN_LIST_BY_CHAIN,
} from '@/config/contracts';
import { SUPPORTED_CHAINS, QMS_CHAIN_ID, getChainMeta } from '@/config/chains';
import { FARMING_BY_CHAIN } from '@/config/farming';
import { toast } from 'sonner';

interface Row {
  name: string;
  address: string;
  status: boolean | null;
  notes?: string;
  hooks?: string[];
}

function buildCore(
  chainId: number,
  deployed: Record<string, boolean | null> = {},
  routerWeth?: string | null,
): Row[] {
  const c = CONTRACTS_BY_CHAIN[chainId];
  const farm = FARMING_BY_CHAIN[chainId];
  const status = (address: string) => deployed[address.toLowerCase()] ?? null;
  return [
    { name: 'UniswapV2Factory', address: c.FACTORY, status: status(c.FACTORY), hooks: ['useLiquidityPools', 'CreatePool'] },
    { name: 'UniswapV2Router02', address: c.ROUTER, status: status(c.ROUTER), hooks: ['useSwapRouter', 'Liquidity', 'Swap'] },
    { name: 'WQMS (standalone wrapper)', address: c.WETH, status: status(c.WETH), hooks: ['Wrap/Unwrap'], notes: 'The router’s WETH() deployment is listed separately when it differs.' },
    ...(routerWeth && routerWeth.toLowerCase() !== c.WETH.toLowerCase()
      ? [{ name: 'Router WETH (Router.WETH())', address: routerWeth, status: status(routerWeth), hooks: ['Native swap/liquidity routes'] }]
      : []),
    { name: 'UniswapV2Library', address: c.LIBRARY, status: status(c.LIBRARY), notes: 'Helper library (no public UI actions)' },
    { name: 'Multicall', address: c.MULTICALL, status: status(c.MULTICALL), hooks: ['Verified batched reads'] },
    { name: 'MultiPoolFarm', address: farm, status: status(farm), hooks: ['/farming', '/admin/farming'] },
  ];
}

function shorten(a: string) {
  return `${a.slice(0, 8)}…${a.slice(-6)}`;
}

function RowItem({ row, explorer }: { row: Row; explorer: string }) {
  const copy = () => {
    navigator.clipboard.writeText(row.address);
    toast.success('Address disalin');
  };
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-card/40 border border-border/40 hover:border-primary/40 transition-colors">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-sm">{row.name}</span>
          {row.status === true ? (
            <Badge className="bg-success/20 text-success border-success/40 gap-1">
              <CheckCircle2 className="w-3 h-3" /> Deployed
            </Badge>
          ) : row.status === false ? (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="w-3 h-3" /> No bytecode
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1 text-warning border-warning/40">
              <Clock className="w-3 h-3" /> Not verified
            </Badge>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground font-mono mt-1 break-all">{row.address}</div>
        {row.notes && <p className="text-[11px] text-muted-foreground mt-1">{row.notes}</p>}
        {row.hooks && (
          <div className="flex flex-wrap gap-1 mt-2">
            {row.hooks.map((h) => (
              <span key={h} className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                {h}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" variant="outline" onClick={copy} aria-label={`Copy ${row.name} contract address`}>
          <Copy className="w-3.5 h-3.5" />
        </Button>
        <a href={`${explorer}/address/${row.address}`} target="_blank" rel="noreferrer">
          <Button size="sm" variant="outline">
            <ExternalLink className="w-3.5 h-3.5 mr-1" /> {shorten(row.address)}
          </Button>
        </a>
      </div>
    </div>
  );
}

function HealthValue({ label, value, healthy }: { label: string; value: string; healthy?: boolean }) {
  return (
    <div className="rounded-lg border border-border/40 bg-card/40 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-sm font-medium ${healthy === false ? 'text-warning' : healthy ? 'text-success' : ''}`}>{value}</p>
    </div>
  );
}

function ChainSection({ chainId }: { chainId: number }) {
  const meta = getChainMeta(chainId);
  const explorer = meta.blockExplorers.default.url;
  const { data: health, isLoading, isFetching, isError, refetch } = useContractHealth(chainId);
  const core = buildCore(chainId, health?.deployed, health?.routerWrappedToken);
  const tokens = TOKEN_LIST_BY_CHAIN[chainId].filter((t) => !t.isNative);

  return (
    <Card className="p-5 mb-6 bg-gradient-to-br from-card/80 to-card/40 backdrop-blur-xl border-primary/20">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-bold">{meta.name}</h2>
          <p className="text-xs text-muted-foreground">
            Chain ID {meta.id} · Native {meta.nativeCurrency.symbol}
          </p>
        </div>
        <a href={explorer} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
          Explorer <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div className="rounded-xl border border-border/50 bg-background/50 p-4 mb-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold">On-chain health checks</h3>
            <p className="text-xs text-muted-foreground mt-1">Live reads verify the factory, router and deployed Multicall path.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void refetch()} disabled={isFetching} aria-label="Refresh contract health checks">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        {isError && !health ? (
          <p role="status" className="text-sm text-warning">Could not query the QMS RPC. Deployment status is unverified.</p>
        ) : isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">Checking deployed bytecode and contract reads…</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <HealthValue label="Factory pairs" value={health?.pairCount === null || health?.pairCount === undefined ? 'Unavailable' : health.pairCount.toString()} />
            <HealthValue
              label="Router WETH()"
              value={health?.routerWrappedToken ? `On-chain: ${shorten(health.routerWrappedToken)}` : 'Unavailable'}
              healthy={health?.routerWrappedToken ? health.deployed[health.routerWrappedToken.toLowerCase()] === true : false}
            />
            <HealthValue
              label="Router → Factory"
              value={health?.routerFactory
                ? health.routerFactory.toLowerCase() === CONTRACTS_BY_CHAIN[chainId].FACTORY.toLowerCase()
                  ? 'Matches configured Factory'
                  : `Mismatch: ${shorten(health.routerFactory)}`
                : 'Unavailable'}
              healthy={health?.routerFactory?.toLowerCase() === CONTRACTS_BY_CHAIN[chainId].FACTORY.toLowerCase()}
            />
            <HealthValue
              label="Multicall aggregate"
              value={health?.multicallVerified ? `Verified at block ${health.blockNumber}` : 'Unavailable or failed'}
              healthy={health?.multicallVerified}
            />
          </div>
        )}
      </div>

      <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Core Contracts</h3>
      <div className="space-y-2 mb-5">
        {core.map((r) => <RowItem key={r.address} row={r} explorer={explorer} />)}
      </div>

      <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Tokens</h3>
      <div className="space-y-2">
        {tokens.map((t) => (
          <RowItem
            key={t.address}
            explorer={explorer}
            row={{ name: `${t.symbol} — ${t.name}`, address: t.address, status: health?.deployed[t.address.toLowerCase()] ?? null }}
          />
        ))}
      </div>
    </Card>
  );
}

export default function ContractStatus() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <SEO
        title="Contract Status — QUANTAX"
        description="Status implementasi smart contract QuantaX di QMS Testnet"
        path="/status"
      />

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/30 to-accent/30 border border-primary/40">
            <FileCode className="w-5 h-5 text-primary" />
          </div>
          <h1 className="font-display text-3xl font-extrabold gradient-text">Contract Status</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          QuantaX saat ini aktif di{' '}
          {SUPPORTED_CHAINS.map((c, i) => (
            <span key={c.id}>
              <span className="text-primary font-semibold">{c.name}</span>
              {i < SUPPORTED_CHAINS.length - 1 ? ' & ' : ''}
            </span>
          ))}
          .
        </p>
      </div>

      <ChainSection chainId={QMS_CHAIN_ID} />
    </div>
  );
}
