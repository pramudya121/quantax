/* eslint-disable @typescript-eslint/no-explicit-any */
import { useWriteContract, useWaitForTransactionReceipt, useReadContract, useReadContracts, useAccount, useChainId } from 'wagmi';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { parseEther, formatEther, parseUnits, formatUnits, encodeFunctionData } from 'viem';
import { getContracts } from '@/config/contracts';
import { QMS_CHAIN_ID } from '@/config/chains';
import { toast } from 'sonner';
import { ROUTER_ABI, FACTORY_ABI, WETH_ABI, ERC20_ABI, PAIR_ABI, MULTICALL_ABI } from '@/config/abis';

function writeOnQms(writeContract: (request: any) => void, chainId: number, request: any) {
  if (chainId !== QMS_CHAIN_ID) {
    toast.error('Switch to QMS Testnet before submitting a transaction.');
    return;
  }
  writeContract(request);
}

export function useRefreshWalletBalances() {
  const queryClient = useQueryClient();

  return useCallback((walletAddress?: `0x${string}`) => {
    const targetAddress = walletAddress?.toLowerCase();
    const matchesAddress = (value: unknown) =>
      !targetAddress || (typeof value === 'string' && value.toLowerCase() === targetAddress);
    const matchesBalanceOf = (value: unknown) => {
      if (!value || typeof value !== 'object') return false;
      const contract = value as { functionName?: unknown; args?: unknown[] };
      return contract.functionName === 'balanceOf' &&
        (!targetAddress || (Array.isArray(contract.args) && matchesAddress(contract.args[0])));
    };

    return queryClient.invalidateQueries({
      predicate: ({ queryKey }) => {
        const [scope, rawFilters] = queryKey;
        if (!rawFilters || typeof rawFilters !== 'object') return false;
        const filters = rawFilters as { address?: unknown; functionName?: unknown; args?: unknown[]; contracts?: unknown[] };

        if (scope === 'balance') return matchesAddress(filters.address);
        if (scope === 'readContract') return matchesBalanceOf(filters);
        if (scope === 'readContracts') return Array.isArray(filters.contracts) && filters.contracts.some(matchesBalanceOf);
        return false;
      },
      refetchType: 'all',
    });
  }, [queryClient]);
}

// ============= ROUTER HOOKS =============
export function useRouter() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess,
    data: receipt,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash });

  const swapExactETHForTokens = (
    amountOutMin: bigint, 
    path: readonly `0x${string}`[], 
    to: `0x${string}`, 
    deadline: bigint, 
    value: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'swapExactETHForTokens',
      args: [amountOutMin, [...path], to, deadline],
      value,
      gas: 300_000n, // Explicit gas limit - QMS Testnet gas estimation can fail for payable functions
    });
  };

  const swapExactTokensForETH = (
    amountIn: bigint,
    amountOutMin: bigint,
    path: readonly `0x${string}`[],
    to: `0x${string}`,
    deadline: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'swapExactTokensForETH',
      args: [amountIn, amountOutMin, [...path], to, deadline],
      gas: 300_000n,
    });
  };

  const swapExactTokensForTokens = (
    amountIn: bigint,
    amountOutMin: bigint,
    path: readonly `0x${string}`[],
    to: `0x${string}`,
    deadline: bigint,
    feeOnTransfer = false
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: feeOnTransfer ? 'swapExactTokensForTokensSupportingFeeOnTransferTokens' : 'swapExactTokensForTokens',
      args: [amountIn, amountOutMin, [...path], to, deadline],
    });
  };

  const swapETHForExactTokens = (
    amountOut: bigint,
    path: readonly `0x${string}`[],
    to: `0x${string}`,
    deadline: bigint,
    value: bigint
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER, abi: ROUTER_ABI, functionName: 'swapETHForExactTokens',
    args: [amountOut, [...path], to, deadline], value, gas: 300_000n,
  });

  const swapTokensForExactETH = (
    amountOut: bigint,
    amountInMax: bigint,
    path: readonly `0x${string}`[],
    to: `0x${string}`,
    deadline: bigint
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER, abi: ROUTER_ABI, functionName: 'swapTokensForExactETH',
    args: [amountOut, amountInMax, [...path], to, deadline], gas: 300_000n,
  });

  const swapTokensForExactTokens = (
    amountOut: bigint,
    amountInMax: bigint,
    path: readonly `0x${string}`[],
    to: `0x${string}`,
    deadline: bigint
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER, abi: ROUTER_ABI, functionName: 'swapTokensForExactTokens',
    args: [amountOut, amountInMax, [...path], to, deadline],
  });

  const swapExactETHForTokensSupportingFeeOnTransferTokens = (
    amountOutMin: bigint, path: readonly `0x${string}`[], to: `0x${string}`,
    deadline: bigint, value: bigint
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER, abi: ROUTER_ABI,
    functionName: 'swapExactETHForTokensSupportingFeeOnTransferTokens',
    args: [amountOutMin, [...path], to, deadline], value, gas: 300_000n,
  });

  const swapExactTokensForETHSupportingFeeOnTransferTokens = (
    amountIn: bigint, amountOutMin: bigint, path: readonly `0x${string}`[],
    to: `0x${string}`, deadline: bigint
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER, abi: ROUTER_ABI,
    functionName: 'swapExactTokensForETHSupportingFeeOnTransferTokens',
    args: [amountIn, amountOutMin, [...path], to, deadline], gas: 300_000n,
  });

  const addLiquidity = (
    tokenA: `0x${string}`,
    tokenB: `0x${string}`,
    amountADesired: bigint,
    amountBDesired: bigint,
    amountAMin: bigint,
    amountBMin: bigint,
    to: `0x${string}`,
    deadline: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'addLiquidity',
      args: [tokenA, tokenB, amountADesired, amountBDesired, amountAMin, amountBMin, to, deadline],
    });
  };

  const addLiquidityETH = (
    token: `0x${string}`,
    amountTokenDesired: bigint,
    amountTokenMin: bigint,
    amountETHMin: bigint,
    to: `0x${string}`,
    deadline: bigint,
    value: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'addLiquidityETH',
      args: [token, amountTokenDesired, amountTokenMin, amountETHMin, to, deadline],
      value,
      gas: 500_000n, // Explicit gas limit for payable function
    });
  };

  const removeLiquidity = (
    tokenA: `0x${string}`,
    tokenB: `0x${string}`,
    liquidity: bigint,
    amountAMin: bigint,
    amountBMin: bigint,
    to: `0x${string}`,
    deadline: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'removeLiquidity',
      args: [tokenA, tokenB, liquidity, amountAMin, amountBMin, to, deadline],
    });
  };

  const removeLiquidityETH = (
    token: `0x${string}`,
    liquidity: bigint,
    amountTokenMin: bigint,
    amountETHMin: bigint,
    to: `0x${string}`,
    deadline: bigint
  ) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.ROUTER,
      abi: ROUTER_ABI,
      functionName: 'removeLiquidityETH',
      args: [token, liquidity, amountTokenMin, amountETHMin, to, deadline],
      gas: 500_000n,
    });
  };

  const removeLiquidityWithPermit = (
    tokenA: `0x${string}`,
    tokenB: `0x${string}`,
    liquidity: bigint,
    amountAMin: bigint,
    amountBMin: bigint,
    to: `0x${string}`,
    deadline: bigint,
    approveMax: boolean,
    v: number,
    r: `0x${string}`,
    s: `0x${string}`
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER,
    abi: ROUTER_ABI,
    functionName: 'removeLiquidityWithPermit',
    args: [tokenA, tokenB, liquidity, amountAMin, amountBMin, to, deadline, approveMax, v, r, s],
    gas: 600_000n,
  });

  const removeLiquidityETHWithPermit = (
    token: `0x${string}`,
    liquidity: bigint,
    amountTokenMin: bigint,
    amountETHMin: bigint,
    to: `0x${string}`,
    deadline: bigint,
    approveMax: boolean,
    v: number,
    r: `0x${string}`,
    s: `0x${string}`
  ) => writeOnQms(writeContract as any, chainId, {
    address: C.ROUTER,
    abi: ROUTER_ABI,
    functionName: 'removeLiquidityETHWithPermit',
    args: [token, liquidity, amountTokenMin, amountETHMin, to, deadline, approveMax, v, r, s],
    gas: 600_000n,
  });

  return {
    swapExactETHForTokens,
    swapExactTokensForETH,
    swapExactTokensForTokens,
    swapETHForExactTokens,
    swapTokensForExactETH,
    swapTokensForExactTokens,
    swapExactETHForTokensSupportingFeeOnTransferTokens,
    swapExactTokensForETHSupportingFeeOnTransferTokens,
    addLiquidity,
    addLiquidityETH,
    removeLiquidity,
    removeLiquidityETH,
    removeLiquidityWithPermit,
    removeLiquidityETHWithPermit,
    hash, 
    isPending, 
    isConfirming, 
    isSuccess,
    receipt,
    error,
    receiptError,
    reset,
  };
}

// ============= FACTORY HOOKS =============
export function useFactory() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const feeToQuery = useReadContract({ address: C.FACTORY, abi: FACTORY_ABI, functionName: 'feeTo', query: { enabled: chainId === QMS_CHAIN_ID } });
  const feeToSetterQuery = useReadContract({ address: C.FACTORY, abi: FACTORY_ABI, functionName: 'feeToSetter', query: { enabled: chainId === QMS_CHAIN_ID } });
  const refetchFeeTo = feeToQuery.refetch;
  const refetchFeeToSetter = feeToSetterQuery.refetch;
  const refetchAdmin = useCallback(() => {
    void refetchFeeTo();
    void refetchFeeToSetter();
  }, [refetchFeeTo, refetchFeeToSetter]);

  const createPair = (tokenA: `0x${string}`, tokenB: `0x${string}`) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.FACTORY,
      abi: FACTORY_ABI,
      functionName: 'createPair',
      args: [tokenA, tokenB],
    });
  };

  const setFeeTo = (feeTo: `0x${string}`) => writeOnQms(writeContract as any, chainId, {
    address: C.FACTORY, abi: FACTORY_ABI, functionName: 'setFeeTo', args: [feeTo],
  });
  const setFeeToSetter = (feeToSetter: `0x${string}`) => writeOnQms(writeContract as any, chainId, {
    address: C.FACTORY, abi: FACTORY_ABI, functionName: 'setFeeToSetter', args: [feeToSetter],
  });

  return {
    createPair, setFeeTo, setFeeToSetter,
    feeTo: feeToQuery.data as `0x${string}` | undefined,
    feeToSetter: feeToSetterQuery.data as `0x${string}` | undefined,
    isReadingAdmin: feeToQuery.isLoading || feeToSetterQuery.isLoading,
    refetchAdmin,
    hash, isPending, isConfirming, isSuccess, error,
  };
}

export function useGetPair(tokenA: `0x${string}` | undefined, tokenB: `0x${string}` | undefined) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.FACTORY as `0x${string}`,
    abi: FACTORY_ABI as any,
    functionName: 'getPair',
    args: tokenA && tokenB ? [tokenA, tokenB] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!tokenA && !!tokenB },
  });
  return { ...result, data: result.data as `0x${string}` | undefined };
}

export function useAllPairs(index: number | undefined) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.FACTORY as `0x${string}`,
    abi: FACTORY_ABI as any,
    functionName: 'allPairs',
    args: index !== undefined ? [BigInt(index)] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && index !== undefined },
  });
  return { ...result, data: result.data as `0x${string}` | undefined };
}

export function useAllPairsLength() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({ 
    address: C.FACTORY as `0x${string}`, 
    abi: FACTORY_ABI as any, 
    functionName: 'allPairsLength',
    query: { enabled: chainId === QMS_CHAIN_ID },
  });
  return { ...result, data: result.data as bigint | undefined };
}

// ============= PAIR HOOKS =============
export function usePairReserves(pairAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'getReserves',
    query: { enabled: chainId === QMS_CHAIN_ID && !!pairAddress && pairAddress !== '0x0000000000000000000000000000000000000000' },
  });
  return { ...result, data: result.data as [bigint, bigint, number] | undefined };
}

export function usePairTokens(pairAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const enabled = chainId === QMS_CHAIN_ID && !!pairAddress && pairAddress !== '0x0000000000000000000000000000000000000000';
  
  const token0Result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'token0',
    query: { enabled },
  });

  const token1Result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'token1',
    query: { enabled },
  });

  return {
    token0: token0Result.data as `0x${string}` | undefined,
    token1: token1Result.data as `0x${string}` | undefined,
    isLoading: token0Result.isLoading || token1Result.isLoading,
  };
}

export function usePairTotalSupply(pairAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'totalSupply',
    query: { enabled: chainId === QMS_CHAIN_ID && !!pairAddress && pairAddress !== '0x0000000000000000000000000000000000000000' },
  });
  return { ...result, data: result.data as bigint | undefined };
}

export function usePairBalance(pairAddress: `0x${string}` | undefined, userAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!pairAddress && !!userAddress && pairAddress !== '0x0000000000000000000000000000000000000000' },
  });
  return { ...result, data: result.data as bigint | undefined };
}

export function usePairAllowance(
  pairAddress: `0x${string}` | undefined, 
  ownerAddress: `0x${string}` | undefined
) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI as any,
    functionName: 'allowance',
    args: ownerAddress ? [ownerAddress, C.ROUTER as `0x${string}`] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!pairAddress && !!ownerAddress && pairAddress !== '0x0000000000000000000000000000000000000000' },
  });
  return { ...result, data: result.data as bigint | undefined };
}

export function usePairPermitData(
  pairAddress: `0x${string}` | undefined,
  ownerAddress: `0x${string}` | undefined
) {
  const chainId = useChainId();
  const enabled = chainId === QMS_CHAIN_ID && !!pairAddress && !!ownerAddress &&
    pairAddress !== '0x0000000000000000000000000000000000000000';
  const domainSeparatorQuery = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI,
    functionName: 'DOMAIN_SEPARATOR',
    query: { enabled },
  });
  const nonceQuery = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI,
    functionName: 'nonces',
    args: ownerAddress ? [ownerAddress] : undefined,
    query: { enabled },
  });
  const nameQuery = useReadContract({
    address: pairAddress,
    abi: PAIR_ABI,
    functionName: 'name',
    query: { enabled },
  });

  return {
    domainSeparator: domainSeparatorQuery.data as `0x${string}` | undefined,
    nonce: nonceQuery.data as bigint | undefined,
    name: nameQuery.data as string | undefined,
    isLoading: domainSeparatorQuery.isLoading || nonceQuery.isLoading || nameQuery.isLoading,
  };
}

export function useApprovePair() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (pairAddress: `0x${string}`, amount: bigint) => {
    writeOnQms(writeContract as any, chainId, {
      address: pairAddress,
      abi: PAIR_ABI,
      functionName: 'approve',
      args: [C.ROUTER as `0x${string}`, amount],
    });
  };

  return { approve, hash, isPending, isConfirming, isSuccess, error };
}


// ============= ROUTER READ HOOKS =============
export function useRouterWETH() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.ROUTER as `0x${string}`,
    abi: ROUTER_ABI as any,
    functionName: 'WETH',
    query: { enabled: chainId === QMS_CHAIN_ID },
  });
  return { ...result, data: result.data as `0x${string}` | undefined };
}

export function useGetAmountsOut(amountIn: bigint | undefined, path: `0x${string}`[]) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.ROUTER as `0x${string}`,
    abi: ROUTER_ABI as any,
    functionName: 'getAmountsOut',
    args: amountIn && amountIn > 0n ? [amountIn, path] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!amountIn && amountIn > 0n && path.length >= 2 },
  });
  return { ...result, data: result.data as bigint[] | undefined };
}

export function useGetAmountsIn(amountOut: bigint | undefined, path: `0x${string}`[]) {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const result = useReadContract({
    address: C.ROUTER as `0x${string}`,
    abi: ROUTER_ABI as any,
    functionName: 'getAmountsIn',
    args: amountOut && amountOut > 0n ? [amountOut, path] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!amountOut && amountOut > 0n && path.length >= 2 },
  });
  return { ...result, data: result.data as bigint[] | undefined };
}

// ============= WETH HOOKS =============
export function useWETH() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  
  const deposit = (value: bigint) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.WETH, 
      abi: WETH_ABI, 
      functionName: 'deposit', 
      value 
    });
  };
  
  const withdraw = (amount: bigint) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.WETH, 
      abi: WETH_ABI, 
      functionName: 'withdraw', 
      args: [amount] 
    });
  };
  
  return { deposit, withdraw, hash, isPending, isConfirming, isSuccess, error, reset };
}

// ============= ERC20 HOOKS =============
export function useTokenBalance(tokenAddress: `0x${string}` | undefined, userAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const result = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI as any,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!tokenAddress && !!userAddress },
  });
  return { ...result, data: result.data as bigint | undefined };
}

export function useTokenAllowance(
  tokenAddress: `0x${string}` | undefined, 
  ownerAddress: `0x${string}` | undefined, 
  spenderAddress: `0x${string}` | undefined
) {
  const chainId = useChainId();
  const result = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI as any,
    functionName: 'allowance',
    args: ownerAddress && spenderAddress ? [ownerAddress, spenderAddress] : undefined,
    query: { enabled: chainId === QMS_CHAIN_ID && !!tokenAddress && !!ownerAddress && !!spenderAddress },
  });
  return { ...result, data: result.data as bigint | undefined };
}

export function useApprove() {
  const chainId = useChainId();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  
  const approve = (tokenAddress: `0x${string}`, spender: `0x${string}`, amount: bigint) => {
    writeOnQms(writeContract as any, chainId, {
      address: tokenAddress, 
      abi: ERC20_ABI, 
      functionName: 'approve', 
      args: [spender, amount] 
    });
  };
  
  return { approve, hash, isPending, isConfirming, isSuccess, error, reset };
}

export function useTokenSymbol(tokenAddress: `0x${string}` | undefined) {
  const chainId = useChainId();
  const result = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI as any,
    functionName: 'symbol',
    query: { enabled: chainId === QMS_CHAIN_ID && !!tokenAddress && tokenAddress !== '0x0000000000000000000000000000000000000000' },
  });
  return { ...result, data: result.data as string | undefined };
}

// ============= MULTICALL HOOKS =============
export function useMulticall() {
  const chainId = useChainId();
  const C = getContracts(chainId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const aggregate = (calls: { target: `0x${string}`; callData: `0x${string}` }[]) => {
    writeOnQms(writeContract as any, chainId, {
      address: C.MULTICALL,
      abi: MULTICALL_ABI,
      functionName: 'aggregate',
      args: [calls],
    });
  };

  return { aggregate, hash, isPending, isConfirming, isSuccess, error };
}

export function useMulticallRead(calls: { address: `0x${string}`; abi: any; functionName: string; args?: any[] }[]) {
  const chainId = useChainId();
  const results = useReadContracts({
    contracts: calls.map(call => ({
      address: call.address,
      abi: call.abi,
      functionName: call.functionName,
      args: call.args,
    })),
    query: { enabled: chainId === QMS_CHAIN_ID },
  });
  return results;
}

// ============= UTILITY EXPORTS =============
export { parseEther, formatEther, parseUnits, formatUnits };
