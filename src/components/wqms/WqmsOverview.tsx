import { formatUnits } from 'viem';
import { ArrowUpRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getExplorerUrl } from '@/config/chains';
import { useWqmsOverview } from '@/hooks/useWQMS';

const short = (a?: string) => (a ? `${a.slice(0, 6)}...${a.slice(-4)}` : '—');
const fmt = (v?: bigint, d = 18) =>
  v === undefined ? '—' : Number(formatUnits(v, d)).toLocaleString(undefined, { maximumFractionDigits: 6 });

export function WqmsOverview() {
  const o = useWqmsOverview();
  const decimals = o.decimals ?? 18;
  const wethMatches = o.routerWeth ? o.routerWeth.toLowerCase() === o.contracts.WETH.toLowerCase() : undefined;
  const factoryMatches = o.routerFactory ? o.routerFactory.toLowerCase() === o.contracts.FACTORY.toLowerCase() : undefined;

  const stats = [
    { label: 'Name', value: o.name ?? '—' },
    { label: 'Symbol', value: o.symbol ?? '—' },
    { label: 'Decimals', value: o.decimals?.toString() ?? '—' },
    { label: 'Total supply', value: fmt(o.totalSupply, decimals) },
    { label: 'Your balance', value: o.balance === undefined ? 'Connect wallet' : fmt(o.balance, decimals) },
  ];

  const links = [
    { label: 'WETH9 (WQMS)', address: o.contracts.WETH, check: undefined as boolean | undefined },
    { label: 'UniswapV2Router02', address: o.contracts.ROUTER, check: undefined as boolean | undefined },
    { label: 'Router.WETH()', address: o.routerWeth, check: wethMatches },
    { label: 'Router.factory()', address: o.routerFactory, check: factoryMatches },
  ];

  return (
    <Card className="border-border/60 bg-card/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">On-chain state</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg border border-border/50 bg-background/40 p-3">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="mt-1 truncate font-mono text-sm font-medium">
                {o.isLoading ? <Skeleton className="h-4 w-16" /> : s.value}
              </dd>
            </div>
          ))}
        </dl>

        <ul className="flex flex-col divide-y divide-border/50 rounded-lg border border-border/50">
          {links.map((l) => (
            <li key={l.label} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <span className="text-muted-foreground">{l.label}</span>
              <span className="flex items-center gap-2">
                {l.check === true && <CheckCircle2 aria-label="Matches config" className="size-4 text-success" />}
                {l.check === false && <AlertTriangle aria-label="Does not match config" className="size-4 text-destructive" />}
                {l.address ? (
                  <a
                    href={getExplorerUrl(undefined, `/address/${l.address}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs hover:text-primary"
                  >
                    {short(l.address)} <ArrowUpRight aria-hidden="true" className="size-3" />
                  </a>
                ) : (
                  <span className="font-mono text-xs text-muted-foreground">—</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
