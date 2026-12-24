import { useState, type ReactNode } from 'react';
import { isAddress, parseEther, formatEther, maxUint256 } from 'viem';
import { useAccount, useBalance } from 'wagmi';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QMS_CHAIN_ID } from '@/config/chains';
import { useWqmsActions, useWqmsAllowance, useWqmsOverview } from '@/hooks/useWQMS';

function parseAmount(value: string): bigint | null {
  if (!/^\d*\.?\d+$/.test(value.trim())) return null;
  try {
    const v = parseEther(value.trim());
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}

const asAddress = (v: string) => (isAddress(v.trim()) ? (v.trim() as `0x${string}`) : null);

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function WqmsActionsPanel() {
  const { address, isConnected } = useAccount();
  const { data: native } = useBalance({ address, chainId: QMS_CHAIN_ID });
  const overview = useWqmsOverview();
  const tx = useWqmsActions();
  const busy = tx.isPending || tx.isConfirming;

  const [wrapAmt, setWrapAmt] = useState('');
  const [unwrapAmt, setUnwrapAmt] = useState('');
  const [dst, setDst] = useState('');
  const [sendAmt, setSendAmt] = useState('');
  const [src, setSrc] = useState('');
  const [fromDst, setFromDst] = useState('');
  const [fromAmt, setFromAmt] = useState('');
  const [spender, setSpender] = useState(overview.contracts.ROUTER);
  const [approveAmt, setApproveAmt] = useState('');

  const spenderAddr = asAddress(spender) ?? undefined;
  const srcAddr = asAddress(src) ?? undefined;
  const { data: myAllowance } = useWqmsAllowance(address, spenderAddr);
  const { data: pulledAllowance } = useWqmsAllowance(srcAddr, address);

  const wqmsBal = overview.balance;
  const fmt = (v?: bigint) => (v === undefined ? '—' : Number(formatEther(v)).toLocaleString(undefined, { maximumFractionDigits: 6 }));

  const submit = (label: string, disabled: boolean, onClick: () => void) => (
    <Button className="w-full" disabled={!isConnected || disabled || busy} onClick={onClick}>
      {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
      {!isConnected ? 'Connect wallet' : busy ? 'Processing...' : label}
    </Button>
  );

  const wrapV = parseAmount(wrapAmt);
  const unwrapV = parseAmount(unwrapAmt);
  const sendV = parseAmount(sendAmt);
  const fromV = parseAmount(fromAmt);
  const approveV = parseAmount(approveAmt);
  const dstAddr = asAddress(dst);
  const fromDstAddr = asAddress(fromDst);

  return (
    <Card className="border-border/60 bg-card/70">
      <CardContent className="p-4 sm:p-6">
        <Tabs defaultValue="wrap">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="wrap">Wrap</TabsTrigger>
            <TabsTrigger value="transfer">Transfer</TabsTrigger>
            <TabsTrigger value="from">Pull</TabsTrigger>
            <TabsTrigger value="approve">Approve</TabsTrigger>
          </TabsList>

          <TabsContent value="wrap" className="mt-5 flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Field id="wrap" label="Wrap QMS → WQMS" hint={`Balance: ${fmt(native?.value)} QMS`}>
                <div className="flex gap-2">
                  <Input id="wrap" inputMode="decimal" placeholder="0.0" value={wrapAmt} onChange={(e) => setWrapAmt(e.target.value)} />
                  <Button variant="outline" type="button" onClick={() => native && setWrapAmt(formatEther(native.value > parseEther('0.01') ? native.value - parseEther('0.01') : 0n))}>
                    Max
                  </Button>
                </div>
              </Field>
              {submit('Wrap (deposit)', !wrapV || (native ? wrapV > native.value : false), () => wrapV && tx.deposit(wrapV))}
            </div>
            <div className="flex flex-col gap-3 border-t border-border/50 pt-6">
              <Field id="unwrap" label="Unwrap WQMS → QMS" hint={`Balance: ${fmt(wqmsBal)} WQMS`}>
                <div className="flex gap-2">
                  <Input id="unwrap" inputMode="decimal" placeholder="0.0" value={unwrapAmt} onChange={(e) => setUnwrapAmt(e.target.value)} />
                  <Button variant="outline" type="button" onClick={() => wqmsBal !== undefined && setUnwrapAmt(formatEther(wqmsBal))}>
                    Max
                  </Button>
                </div>
              </Field>
              {submit('Unwrap (withdraw)', !unwrapV || (wqmsBal !== undefined && unwrapV > wqmsBal), () => unwrapV && tx.withdraw(unwrapV))}
            </div>
          </TabsContent>

          <TabsContent value="transfer" className="mt-5 flex flex-col gap-4">
            <Field id="dst" label="Recipient">
              <Input id="dst" placeholder="0x..." value={dst} onChange={(e) => setDst(e.target.value)} aria-invalid={!!dst && !dstAddr} />
            </Field>
            <Field id="send" label="Amount (WQMS)" hint={`Balance: ${fmt(wqmsBal)}`}>
              <Input id="send" inputMode="decimal" placeholder="0.0" value={sendAmt} onChange={(e) => setSendAmt(e.target.value)} />
            </Field>
            {submit('Transfer', !dstAddr || !sendV || (wqmsBal !== undefined && sendV > wqmsBal), () => dstAddr && sendV && tx.transfer(dstAddr, sendV))}
          </TabsContent>

          <TabsContent value="from" className="mt-5 flex flex-col gap-4">
            <p className="text-xs leading-5 text-muted-foreground">
              Move WQMS from another wallet that has approved you as spender (<code className="font-mono">transferFrom</code>).
            </p>
            <Field id="src" label="From (owner)" hint={srcAddr ? `Your allowance: ${fmt(pulledAllowance)}` : undefined}>
              <Input id="src" placeholder="0x..." value={src} onChange={(e) => setSrc(e.target.value)} aria-invalid={!!src && !srcAddr} />
            </Field>
            <Field id="fromDst" label="To">
              <div className="flex gap-2">
                <Input id="fromDst" placeholder="0x..." value={fromDst} onChange={(e) => setFromDst(e.target.value)} aria-invalid={!!fromDst && !fromDstAddr} />
                <Button variant="outline" type="button" disabled={!address} onClick={() => address && setFromDst(address)}>
                  Me
                </Button>
              </div>
            </Field>
            <Field id="fromAmt" label="Amount (WQMS)">
              <Input id="fromAmt" inputMode="decimal" placeholder="0.0" value={fromAmt} onChange={(e) => setFromAmt(e.target.value)} />
            </Field>
            {submit(
              'Transfer from',
              !srcAddr || !fromDstAddr || !fromV || (pulledAllowance !== undefined && fromV > pulledAllowance),
              () => srcAddr && fromDstAddr && fromV && tx.transferFrom(srcAddr, fromDstAddr, fromV),
            )}
          </TabsContent>

          <TabsContent value="approve" className="mt-5 flex flex-col gap-4">
            <Field id="spender" label="Spender" hint={spenderAddr ? `Current allowance: ${myAllowance === maxUint256 ? 'Unlimited' : fmt(myAllowance)}` : undefined}>
              <Input id="spender" placeholder="0x..." value={spender} onChange={(e) => setSpender(e.target.value as `0x${string}`)} aria-invalid={!!spender && !spenderAddr} />
            </Field>
            <Field id="approveAmt" label="Amount (WQMS)">
              <div className="flex gap-2">
                <Input id="approveAmt" inputMode="decimal" placeholder="0.0" value={approveAmt} onChange={(e) => setApproveAmt(e.target.value)} />
                <Button variant="outline" type="button" disabled={!spenderAddr || busy || !isConnected} onClick={() => spenderAddr && tx.approve(spenderAddr, maxUint256)}>
                  Unlimited
                </Button>
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              {submit('Approve', !spenderAddr || !approveV, () => spenderAddr && approveV && tx.approve(spenderAddr, approveV))}
              <Button variant="outline" disabled={!isConnected || !spenderAddr || busy || !myAllowance} onClick={() => spenderAddr && tx.approve(spenderAddr, 0n)}>
                Revoke
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
