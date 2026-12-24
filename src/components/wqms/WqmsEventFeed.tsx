import { useState } from 'react';
import { formatEther } from 'viem';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getExplorerUrl } from '@/config/chains';
import { useWqmsEvents, type WqmsEvent, type WqmsEventName } from '@/hooks/useWQMS';

const short = (a: unknown) => (typeof a === 'string' ? `${a.slice(0, 6)}...${a.slice(-4)}` : '—');
const FILTERS: (WqmsEventName | 'All')[] = ['All', 'Deposit', 'Withdrawal', 'Transfer', 'Approval'];

function describe(e: WqmsEvent) {
  const amount = typeof e.args.wad === 'bigint' ? Number(formatEther(e.args.wad)).toLocaleString(undefined, { maximumFractionDigits: 4 }) : '—';
  switch (e.name) {
    case 'Deposit':
      return `${short(e.args.dst)} wrapped ${amount} QMS`;
    case 'Withdrawal':
      return `${short(e.args.src)} unwrapped ${amount} WQMS`;
    case 'Transfer':
      return `${short(e.args.src)} → ${short(e.args.dst)} · ${amount}`;
    case 'Approval':
      return `${short(e.args.src)} approved ${short(e.args.guy)}`;
  }
}

export function WqmsEventFeed() {
  const { data, isLoading, isError } = useWqmsEvents();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const events = (data ?? []).filter((e) => filter === 'All' || e.name === filter);

  return (
    <Card className="border-border/60 bg-card/70">
      <CardHeader className="flex flex-col gap-3 pb-3">
        <CardTitle className="text-base">WQMS events</CardTitle>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter events">
          {FILTERS.map((f) => (
            <Button key={f} size="sm" variant={filter === f ? 'default' : 'outline'} className="h-7 px-2.5 text-xs" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">Could not load events from the RPC.</p>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events in the last 5,000 blocks.</p>
        ) : (
          <ul className="flex max-h-96 flex-col divide-y divide-border/50 overflow-y-auto">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Badge variant="secondary" className="shrink-0 text-[11px]">{e.name}</Badge>
                  <span className="truncate font-mono text-xs">{describe(e)}</span>
                </div>
                <a
                  href={getExplorerUrl(undefined, `/tx/${e.txHash}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View transaction in block ${e.blockNumber.toString()}`}
                  className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                >
                  #{e.blockNumber.toString()} <ArrowUpRight aria-hidden="true" className="size-3" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
