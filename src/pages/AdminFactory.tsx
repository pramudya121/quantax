import { useEffect, useState } from 'react';
import { isAddress, type Address, zeroAddress } from 'viem';
import { useAccount, useChainId } from 'wagmi';
import { Shield, Loader2, Settings2 } from 'lucide-react';
import { SEO } from '@/components/seo/SEO';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFactory } from '@/hooks/useContract';
import { QMS_CHAIN_ID } from '@/config/chains';
import { toast } from 'sonner';

export default function AdminFactory() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const factory = useFactory();
  const [feeToInput, setFeeToInput] = useState('');
  const [setterInput, setSetterInput] = useState('');
  const isOwner = Boolean(address && factory.feeToSetter && address.toLowerCase() === factory.feeToSetter.toLowerCase());
  const { isSuccess: factorySuccess, error: factoryError, refetchAdmin } = factory;

  useEffect(() => {
    if (factorySuccess) {
      toast.success('Factory setting updated');
      refetchAdmin();
    }
    if (factoryError) toast.error('Factory update failed', { description: factoryError.message.slice(0, 160) });
  }, [factorySuccess, factoryError, refetchAdmin]);

  const updateFeeTo = () => {
    if (!isAddress(feeToInput)) return toast.error('Enter a valid fee recipient address');
    factory.setFeeTo(feeToInput as Address);
  };

  const updateSetter = () => {
    if (!isAddress(setterInput) || setterInput.toLowerCase() === zeroAddress) {
      return toast.error('Enter a valid, non-zero fee setter address');
    }
    if (!window.confirm('This changes Factory administration. The current wallet may permanently lose control. Continue?')) return;
    factory.setFeeToSetter(setterInput as Address);
  };

  return (
    <main className="container mx-auto max-w-3xl px-4 py-10 pb-24">
      <SEO title="Factory Admin — QUANTAX" description="Owner-only fee configuration for the QUANTAX Factory contract." path="/admin/factory" />
      <header className="mb-8">
        <div className="mb-3 inline-flex size-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary"><Settings2 aria-hidden="true" /></div>
        <h1 className="text-3xl font-bold">Factory administration</h1>
        <p className="mt-2 text-muted-foreground">On-chain fee configuration. Only the current fee setter can submit changes.</p>
      </header>
      {!isConnected ? (
        <Card><CardContent className="flex items-center gap-3 p-6"><Shield className="text-muted-foreground" /><p>Connect the Factory owner wallet to continue.</p></CardContent></Card>
      ) : chainId !== QMS_CHAIN_ID ? (
        <Card><CardContent className="p-6">Switch to QMS Testnet to read and update this Factory.</CardContent></Card>
      ) : factory.isReadingAdmin ? (
        <Card><CardContent className="flex items-center gap-3 p-6"><Loader2 className="animate-spin" /> Reading Factory permissions…</CardContent></Card>
      ) : !isOwner ? (
        <Card><CardContent className="flex items-start gap-3 p-6"><Shield className="mt-1 text-destructive" /><div><h2 className="font-semibold">Access denied</h2><p className="mt-1 text-sm text-muted-foreground">Connected wallet is not the Factory fee setter.</p><p className="mt-3 break-all font-mono text-xs">Fee setter: {factory.feeToSetter ?? 'Unavailable'}<br />Connected: {address}</p></div></CardContent></Card>
      ) : (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader><CardTitle>Fee recipient</CardTitle><CardDescription>Current recipient: <span className="break-all font-mono">{factory.feeTo ?? 'Unavailable'}</span></CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1"><Label htmlFor="factory-fee-to">New recipient</Label><Input id="factory-fee-to" value={feeToInput} onChange={(e) => setFeeToInput(e.target.value)} placeholder="0x…" className="mt-2 font-mono" autoComplete="off" /></div>
              <Button onClick={updateFeeTo} disabled={factory.isPending || factory.isConfirming}>{factory.isPending || factory.isConfirming ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}Update fee recipient</Button>
            </CardContent>
          </Card>
          <Card className="border-destructive/30">
            <CardHeader><CardTitle>Transfer fee-setter authority</CardTitle><CardDescription>This hands over Factory fee administration. The new address must control its wallet.</CardDescription></CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1"><Label htmlFor="factory-setter">New fee setter</Label><Input id="factory-setter" value={setterInput} onChange={(e) => setSetterInput(e.target.value)} placeholder="0x…" className="mt-2 font-mono" autoComplete="off" /></div>
              <Button variant="destructive" onClick={updateSetter} disabled={factory.isPending || factory.isConfirming}>{factory.isPending || factory.isConfirming ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}Transfer authority</Button>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
