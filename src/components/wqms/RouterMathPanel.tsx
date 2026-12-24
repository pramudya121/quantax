import { useMemo, useState } from 'react';
import { formatEther, parseEther } from 'viem';
import { useChainId } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getContracts, getTokenList } from '@/config/contracts';
import { useGetAmountsIn, useGetAmountsOut } from '@/hooks/useContract';
import { useRouterMath } from '@/hooks/useWQMS';

const toWei = (v: string) => {
  if (!/^\d*\.?\d+$/.test(v.trim())) return 0n;
  try {
    return parseEther(v.trim());
  } catch {
    return 0n;
  }
};
const show = (v?: bigint) => (v === undefined ? '—' : Number(formatEther(v)).toLocaleString(undefined, { maximumFractionDigits: 8 }));

function NumField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" placeholder="0.0" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Result({ label, value, loading, error }: { label: string; value?: bigint; loading?: boolean; error?: boolean }) {
  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3" aria-live="polite">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold">{loading ? '...' : error ? 'Reverted' : show(value)}</p>
    </div>
  );
}

function PureCalc({ fn, firstLabel, resultLabel }: { fn: 'quote' | 'getAmountOut' | 'getAmountIn'; firstLabel: string; resultLabel: string }) {
  const [a, setA] = useState('');
  const [rIn, setRIn] = useState('');
  const [rOut, setROut] = useState('');
  const args = useMemo(() => [toWei(a), toWei(rIn), toWei(rOut)] as [bigint, bigint, bigint], [a, rIn, rOut]);
  const ready = args.every((x) => x > 0n);
  const { data, isFetching, isError } = useRouterMath(fn, ready ? args : undefined);
  const reserveLabels = fn === 'quote' ? ['Reserve A', 'Reserve B'] : ['Reserve in', 'Reserve out'];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <NumField id={`${fn}-a`} label={firstLabel} value={a} onChange={setA} />
        <NumField id={`${fn}-r1`} label={reserveLabels[0]} value={rIn} onChange={setRIn} />
        <NumField id={`${fn}-r2`} label={reserveLabels[1]} value={rOut} onChange={setROut} />
      </div>
      <Result label={resultLabel} value={ready ? data : undefined} loading={ready && isFetching && data === undefined} error={ready && isError} />
    </div>
  );
}

function PathCalc() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const tokens = getTokenList(chainId).filter((t) => !t.isNative);
  const [mode, setMode] = useState<'out' | 'in'>('out');
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState<string>(C.WETH);
  const [via, setVia] = useState<string>('none');
  const [to, setTo] = useState<string>(tokens.find((t) => t.symbol === 'QTX')?.address ?? tokens[1]?.address ?? '');

  const path = useMemo(
    () => [from, ...(via !== 'none' ? [via] : []), to].filter(Boolean) as `0x${string}`[],
    [from, via, to],
  );
  const valid = new Set(path.map((p) => p.toLowerCase())).size === path.length && path.length >= 2;
  const wei = toWei(amount);
  const outQ = useGetAmountsOut(mode === 'out' && valid ? wei : undefined, path);
  const inQ = useGetAmountsIn(mode === 'in' && valid ? wei : undefined, path);
  const q = mode === 'out' ? outQ : inQ;
  const sym = (addr: string) => tokens.find((t) => t.address.toLowerCase() === addr.toLowerCase())?.symbol ?? '?';

  const picker = (id: string, label: string, value: string, set: (v: string) => void, allowNone = false) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={set}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          {allowNone && <SelectItem value="none">Direct</SelectItem>}
          {tokens.map((t) => <SelectItem key={t.address} value={t.address}>{t.symbol}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Calculation direction">
        {(['out', 'in'] as const).map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-md border px-3 py-2 text-sm transition-colors ${mode === m ? 'border-primary bg-primary/10 text-foreground' : 'border-border/60 text-muted-foreground hover:text-foreground'}`}
          >
            {m === 'out' ? 'getAmountsOut' : 'getAmountsIn'}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {picker('path-from', 'From', from, setFrom)}
        {picker('path-via', 'Via (hop)', via, setVia, true)}
        {picker('path-to', 'To', to, setTo)}
      </div>
      <NumField id="path-amt" label={mode === 'out' ? `Amount in (${sym(from)})` : `Amount out (${sym(to)})`} value={amount} onChange={setAmount} />
      {!valid && <p className="text-xs text-destructive">Each token in the path must be different.</p>}
      {q.data && (
        <ol className="flex flex-wrap items-center gap-2 font-mono text-xs" aria-label="Amounts per hop">
          {q.data.map((v, i) => (
            <li key={i} className="rounded-md border border-border/60 px-2 py-1">
              {show(v)} {sym(path[i])}
            </li>
          ))}
        </ol>
      )}
      <Result
        label={mode === 'out' ? `You receive (${sym(to)})` : `You pay (${sym(from)})`}
        value={q.data ? (mode === 'out' ? q.data[q.data.length - 1] : q.data[0]) : undefined}
        loading={wei > 0n && valid && q.isFetching && !q.data}
        error={wei > 0n && valid && q.isError}
      />
    </div>
  );
}

export function RouterMathPanel() {
  return (
    <Card className="border-border/60 bg-card/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Router calculator</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="path">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="path">Path</TabsTrigger>
            <TabsTrigger value="quote">Quote</TabsTrigger>
            <TabsTrigger value="out">Out</TabsTrigger>
            <TabsTrigger value="in">In</TabsTrigger>
          </TabsList>
          <TabsContent value="path" className="mt-5"><PathCalc /></TabsContent>
          <TabsContent value="quote" className="mt-5">
            <PureCalc fn="quote" firstLabel="Amount A" resultLabel="quote() → amount B (no fee)" />
          </TabsContent>
          <TabsContent value="out" className="mt-5">
            <PureCalc fn="getAmountOut" firstLabel="Amount in" resultLabel="getAmountOut() → amount out (0.3% fee)" />
          </TabsContent>
          <TabsContent value="in" className="mt-5">
            <PureCalc fn="getAmountIn" firstLabel="Amount out" resultLabel="getAmountIn() → amount in required" />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
