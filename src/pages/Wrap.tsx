import { SEO } from '@/components/seo/SEO';
import { WqmsOverview } from '@/components/wqms/WqmsOverview';
import { WqmsActionsPanel } from '@/components/wqms/WqmsActionsPanel';
import { WqmsEventFeed } from '@/components/wqms/WqmsEventFeed';
import { RouterMathPanel } from '@/components/wqms/RouterMathPanel';

export default function Wrap() {
  return (
    <div className="min-h-[calc(100vh-80px)] px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      <SEO
        title="Wrap QMS & Router Tools — QUANTAX"
        description="Wrap and unwrap QMS, transfer and approve WQMS, and compute router quotes directly against the QMS Testnet contracts."
        path="/wrap"
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="border-b border-border/60 pb-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">WETH9 · UniswapV2Router02</p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl text-balance">Wrap &amp; router tools</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground text-pretty">
            Every WQMS function — deposit, withdraw, transfer, transferFrom, approve — plus the router&apos;s on-chain pricing math.
          </p>
        </header>

        <WqmsOverview />

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <section aria-label="WQMS actions" className="flex min-w-0 flex-col gap-6">
            <WqmsActionsPanel />
            <WqmsEventFeed />
          </section>
          <section aria-label="Router calculator" className="min-w-0">
            <RouterMathPanel />
          </section>
        </div>
      </div>
    </div>
  );
}
