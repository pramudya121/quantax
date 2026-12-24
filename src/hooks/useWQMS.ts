/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect } from 'react';
import { useAccount, useChainId, usePublicClient, useReadContract, useReadContracts, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getContracts } from '@/config/contracts';
import { QMS_CHAIN_ID } from '@/config/chains';
import { ROUTER_ABI, WETH_ABI } from '@/config/abis';

const enabledOn = (chainId: number) => chainId === QMS_CHAIN_ID;

/** Every view function exposed by WETH9 (WQMS) plus the router's WETH()/factory() wiring. */
export function useWqmsOverview() {
  const chainId = useChainId();
  const { address } = useAccount();
  const C = getContracts(chainId);

  const result = useReadContracts({
    contracts: [
      { address: C.WETH, abi: WETH_ABI, functionName: 'name' },
      { address: C.WETH, abi: WETH_ABI, functionName: 'symbol' },
      { address: C.WETH, abi: WETH_ABI, functionName: 'decimals' },
      { address: C.WETH, abi: WETH_ABI, functionName: 'totalSupply' },
      { address: C.WETH, abi: WETH_ABI, functionName: 'balanceOf', args: [address ?? '0x0000000000000000000000000000000000000000'] },
      { address: C.ROUTER, abi: ROUTER_ABI, functionName: 'WETH' },
      { address: C.ROUTER, abi: ROUTER_ABI, functionName: 'factory' },
    ],
    query: { enabled: enabledOn(chainId), refetchInterval: 15_000 },
  });

  const d = result.data;
  return {
    ...result,
    contracts: C,
    name: d?.[0]?.result as string | undefined,
    symbol: d?.[1]?.result as string | undefined,
    decimals: d?.[2]?.result as number | undefined,
    totalSupply: d?.[3]?.result as bigint | undefined,
    balance: address ? (d?.[4]?.result as bigint | undefined) : undefined,
    routerWeth: d?.[5]?.result as `0x${string}` | undefined,
    routerFactory: d?.[6]?.result as `0x${string}` | undefined,
  };
}

export function useWqmsAllowance(owner?: `0x${string}`, spender?: `0x${string}`) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.WETH,
    abi: WETH_ABI,
    functionName: 'allowance',
    args: owner && spender ? [owner, spender] : undefined,
    query: { enabled: enabledOn(chainId) && !!owner && !!spender },
  });
  return { ...result, data: result.data as bigint | undefined };
}

/** Write access to every non-view WETH9 function: deposit, withdraw, transfer, transferFrom, approve. */
export function useWqmsActions() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error, reset, variables } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (!isSuccess) return;
    const fn = (variables as any)?.functionName as string | undefined;
    toast.success(`WQMS ${fn ?? 'transaction'} confirmed`, { id: 'wqms-tx' });
    queryClient.invalidateQueries();
  }, [isSuccess, variables, queryClient]);

  useEffect(() => {
    if (!error) return;
    toast.error((error as any).shortMessage ?? error.message, { id: 'wqms-tx' });
  }, [error]);

  const send = (request: any) => {
    if (chainId !== QMS_CHAIN_ID) {
      toast.error('Switch to QMS Testnet before submitting a transaction.');
      return;
    }
    toast.loading('Confirm in your wallet...', { id: 'wqms-tx' });
    writeContract({ address: C.WETH, abi: WETH_ABI, ...request });
  };

  return {
    deposit: (value: bigint) => send({ functionName: 'deposit', value }),
    withdraw: (wad: bigint) => send({ functionName: 'withdraw', args: [wad] }),
    transfer: (dst: `0x${string}`, wad: bigint) => send({ functionName: 'transfer', args: [dst, wad] }),
    transferFrom: (src: `0x${string}`, dst: `0x${string}`, wad: bigint) =>
      send({ functionName: 'transferFrom', args: [src, dst, wad] }),
    approve: (guy: `0x${string}`, wad: bigint) => send({ functionName: 'approve', args: [guy, wad] }),
    hash,
    isPending,
    isConfirming,
    isSuccess,
    reset,
  };
}

export type WqmsEventName = 'Deposit' | 'Withdrawal' | 'Transfer' | 'Approval';

export interface WqmsEvent {
  id: string;
  name: WqmsEventName;
  blockNumber: bigint;
  txHash: `0x${string}`;
  args: Record<string, unknown>;
}

const LOOKBACK_BLOCKS = 5_000n;

/** Recent Deposit / Withdrawal / Transfer / Approval events emitted by WQMS. */
export function useWqmsEvents() {
  const chainId = useChainId();
  const client = usePublicClient({ chainId: QMS_CHAIN_ID });
  const C = getContracts(chainId);

  return useQuery({
    queryKey: ['wqms-events', C.WETH],
    enabled: enabledOn(chainId) && !!client,
    refetchInterval: 20_000,
    queryFn: async (): Promise<WqmsEvent[]> => {
      if (!client) return [];
      const latest = await client.getBlockNumber();
      const fromBlock = latest > LOOKBACK_BLOCKS ? latest - LOOKBACK_BLOCKS : 0n;
      const logs = await client.getContractEvents({ address: C.WETH, abi: WETH_ABI, fromBlock, toBlock: latest });
      return logs
        .map((log: any) => ({
          id: `${log.transactionHash}-${log.logIndex}`,
          name: log.eventName as WqmsEventName,
          blockNumber: log.blockNumber as bigint,
          txHash: log.transactionHash as `0x${string}`,
          args: (log.args ?? {}) as Record<string, unknown>,
        }))
        .sort((a, b) => (a.blockNumber === b.blockNumber ? 0 : a.blockNumber > b.blockNumber ? -1 : 1))
        .slice(0, 40);
    },
  });
}

/** Router pure/view math helpers: quote, getAmountOut, getAmountIn. */
export function useRouterMath(fn: 'quote' | 'getAmountOut' | 'getAmountIn', args?: [bigint, bigint, bigint]) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.ROUTER,
    abi: ROUTER_ABI,
    functionName: fn,
    args,
    query: { enabled: enabledOn(chainId) && !!args && args[0] > 0n && args[1] > 0n && args[2] > 0n },
  });
  return { ...result, data: result.data as bigint | undefined };
}
