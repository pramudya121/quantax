import { useState } from 'react';
import { parseEther, formatEther } from 'viem';
import { useAccount, useBalance } from 'wagmi';
import { ArrowDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { QMS_CHAIN_ID } from '@/config/chains';
import { useWqmsActions, useWqmsOverview } from '@/hooks/useWQMS';

type Mode = 'wrap' | 'unwrap';

const GAS_RESERVE = parseEther('0.01');

function parseAmount(value: string): bigint | null {
  if (!/^\d*\.?\d+$/.test(value.trim())) return null;
  try {
    const v = parseEther(value.trim());
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}

const fmt = (v?: bigint) =>
  v === undefined ? '—' : Number(formatEther(v)).toLocaleString(undefined, { maximumFractionDigits: 6 });

export function WrapCard() {
  const { address, isConnected } = useAccount();
  const { data: native } = useBalance({ address, chainId: QMS_CHAIN_ID });
  const { balance: wqmsBal } = useWqmsOverview();
  const tx = useWqmsActions();
  const busy = tx.isPending || tx.isConfirming;

  const [mode, setMode] = useState<Mode>('wrap');
  const [amount, setAmount] = useState('');

  const isWrap = mode === 'wrap';
  const fromSymbol = isWrap ? 'QMS' : 'WQMS';
  const toSymbol = isWrap ? 'WQMS' : 'QMS';
  const fromBal = isWrap ? native?.value : wqmsBal;
  const toBal = isWrap ? wqmsBal : native?.value;
  const value = parseAmount(amount);
  const insufficient = value !== null && fromBal !== undefined && value > fromBal;

  const setMax = () => {
    if (fromBal === undefined) return;
    setAmount(formatEther(isWrap ? (fromBal > GAS_RESERVE ? fromBal - GAS_RESERVE : 0n) : fromBal));
  };

  const flip = () => {
    setMode(isWrap ? 'unwrap' : 'wrap');
    setAmount('');
  };

  const submit = () => {
    if (!value) return;
    if (isWrap) tx.deposit(value);
    else tx.withdraw(value);
  };

  const label = !isConnected
    ? 'Connect wallet'
    : busy
      ? 'Processing...'
      : !value
        ? 'Enter an amount'
        : insufficient
          ? `Insufficient ${fromSymbol}`
          : isWrap
            ? 'Wrap'
            : 'Unwrap';

  return (
    <Card className="border-border/60 bg-card/70 shadow-lg shadow-black/10">
      <CardContent className="flex flex-col gap-3 p-4 sm:p-6">
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <Label htmlFor="wrap-amount">You pay</Label>
            <span>Balance: {fmt(fromBal)}</span>
          </div>
          <div className="flex items-center gap-3">
            <Input
              id="wrap-amount"
              inputMode="decimal"
              placeholder="0.0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-auto border-0 bg-transparent p-0 font-display text-2xl shadow-none focus-visible:ring-0"
            />
            <Button variant="outline" size="sm" type="button" onClick={setMax} disabled={fromBal === undefined}>
              Max
            </Button>
            <span className="min-w-16 text-right font-semibold">{fromSymbol}</span>
          </div>
        </div>

        <div className="-my-5 flex justify-center">
          <Button
            variant="outline"
            size="icon"
            type="button"
            onClick={flip}
            className="relative z-10 rounded-full bg-card"
            aria-label={`Switch to ${isWrap ? 'unwrap' : 'wrap'}`}
          >
            <ArrowDown aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>You receive</span>
            <span>Balance: {fmt(toBal)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-2xl text-foreground">{value ? formatEther(value) : '0.0'}</span>
            <span className="min-w-16 text-right font-semibold">{toSymbol}</span>
          </div>
        </div>

        <p className="text-center text-xs leading-5 text-muted-foreground">
          1 {fromSymbol} = 1 {toSymbol} · no fees, only gas
        </p>

        <Button size="lg" className="w-full" disabled={!isConnected || !value || insufficient || busy} onClick={submit}>
          {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {label}
        </Button>
      </CardContent>
    </Card>
  );
}
