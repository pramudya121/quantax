import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDownUp, Settings, Loader2, ExternalLink, Check, Info, X, Flame, Wallet, RotateCw, Route, Zap, Clock, ChevronDown, RefreshCw, Sparkles } from 'lucide-react';
import { useAccount, useBalance } from 'wagmi';
import { useChainId } from 'wagmi';
import { parseUnits, formatUnits, formatEther, parseEther } from 'viem';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { TokenSelector } from './TokenSelector';
import { PriceImpactWarning } from './PriceImpactWarning';
import { getTokenList, TokenInfo, getContracts } from '@/config/contracts';
import { useRouter, useApprove, useTokenBalance, useTokenAllowance, useGetPair, usePairReserves, usePairTokens, useWETH, useRouterWETH, useRefreshWalletBalances } from '@/hooks/useContract';
import { useBestRoute, useBestRouteForOutput } from '@/hooks/useSwapRouter';
import { RouteComparison } from './RouteComparison';
import { useWallet } from '@/hooks/useWallet';
import { usePriceImpact, useTokenPrices } from '@/hooks/usePrices';
import { parseTransactionError, getErrorToastConfig } from '@/lib/transactionErrors';
import { sanitizeAmountInput, sanitizeSlippage, getSafeDeadline, calculateMinOutput, getSafeApprovalAmount, needsTokenApproval, validatePreTx } from '@/lib/inputValidation';
import { WalletConnectModal } from '@/components/wallet/WalletConnectModal';
import { SwapConfirmModal } from './SwapConfirmModal';
import { useTransactionHistory } from '@/hooks/useTransactionHistory';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function SwapCard() {
  const { address, isConnected } = useAccount();
  const refreshWalletBalances = useRefreshWalletBalances();
  const { isCorrectNetwork, switchToQMS } = useWallet();

  const chainId = useChainId();
  const C = getContracts(chainId);
  const tokenList = useMemo(() => getTokenList(chainId), [chainId]);
  const [fromToken, setFromToken] = useState<TokenInfo | null>(tokenList[0]);
  const [toToken, setToToken] = useState<TokenInfo | null>(tokenList[2]);
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [tradeMode, setTradeMode] = useState<'exact-input' | 'exact-output'>('exact-input');
  const [feeOnTransfer, setFeeOnTransfer] = useState(false);
  const [slippage, setSlippage] = useState(0.5);
  const [showSettings, setShowSettings] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [lastSwapParams, setLastSwapParams] = useState<{
    from: string;
    to: string;
    fromToken: TokenInfo;
    toToken: TokenInfo;
  } | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [autoSlippage, setAutoSlippage] = useState(true);
  const [processedHash, setProcessedHash] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const handleSwapRef = useRef<(() => Promise<void>) | null>(null);

  const NATIVE_GAS_RESERVE = 0.01;

  // Reset token selection when the active network changes.
  useEffect(() => {
    setFromToken(tokenList[0] ?? null);
    setToToken(tokenList[2] ?? tokenList[1] ?? null);
    setFromAmount('');
    setToAmount('');
  }, [chainId, tokenList]);

  const router = useRouter();
  const weth = useWETH();
  const { data: routerWETH } = useRouterWETH();
  const { prices, getPrice } = useTokenPrices();
  const { approve, isPending: isApproving, isSuccess: approveSuccess, hash: approveHash, error: approveError } = useApprove();
  const { addTransaction, updateTransaction } = useTransactionHistory();

  // Detect if this is a wrap/unwrap (QMS <-> WQMS)
  const isWrapUnwrap = useMemo(() => {
    if (!fromToken || !toToken) return false;
    const fromIsNative = fromToken.isNative;
    const toIsNative = toToken.isNative;
    const isWrappedAddr = (t: TokenInfo) =>
      !t.isNative && t.address.toLowerCase() === C.WETH.toLowerCase();
    return (fromIsNative && isWrappedAddr(toToken)) || (isWrappedAddr(fromToken) && toIsNative);
  }, [fromToken, toToken, C.WETH]);

  const isWrappedToken = (t: TokenInfo | null) =>
    !!t && !t.isNative && t.address.toLowerCase() === C.WETH.toLowerCase();
  const isWrapping = fromToken?.isNative && isWrappedToken(toToken);
  const isUnwrapping = isWrappedToken(fromToken) && toToken?.isNative;

  const { data: nativeBalance } = useBalance({ address });
  const { data: tokenBalance } = useTokenBalance(
    fromToken && !fromToken.isNative ? (fromToken.address as `0x${string}`) : undefined,
    address
  );

  // Use router's actual WETH address if available, fallback to configured
  const wethAddress = useMemo(() => {
    return (routerWETH || C.WETH) as `0x${string}`;
  }, [routerWETH, C.WETH]);

  // Log WETH mismatch for debugging
  useEffect(() => {
    if (routerWETH && routerWETH.toLowerCase() !== C.WETH.toLowerCase()) {
      console.warn(`⚠️ Wrapped-native mismatch! Router: ${routerWETH}, Config: ${C.WETH}`);
    }
  }, [routerWETH, C.WETH]);

  // Get pair for price impact calculation
  const fromAddr = useMemo(() => {
    if (!fromToken) return undefined;
    return (fromToken.isNative ? wethAddress : fromToken.address) as `0x${string}`;
  }, [fromToken, wethAddress]);
  const toAddr = useMemo(() => {
    if (!toToken) return undefined;
    return (toToken.isNative ? wethAddress : toToken.address) as `0x${string}`;
  }, [toToken, wethAddress]);

  const typedAmountIn = useMemo(() => {
    if (!fromAmount || !fromToken) return undefined;
    try {
      const amount = parseUnits(fromAmount.startsWith('.') ? `0${fromAmount}` : fromAmount, fromToken.decimals ?? 18);
      return amount > 0n ? amount : undefined;
    } catch {
      return undefined;
    }
  }, [fromAmount, fromToken]);
  const requestedAmountOut = useMemo(() => {
    if (!toAmount || !toToken) return undefined;
    try {
      const amount = parseUnits(toAmount.startsWith('.') ? `0${toAmount}` : toAmount, toToken.decimals ?? 18);
      return amount > 0n ? amount : undefined;
    } catch {
      return undefined;
    }
  }, [toAmount, toToken]);

  const routeFrom = isWrapUnwrap ? undefined : fromAddr;
  const routeTo = isWrapUnwrap ? undefined : toAddr;
  const inputQuote = useBestRoute(routeFrom, routeTo, tradeMode === 'exact-input' ? typedAmountIn : undefined);
  const outputQuote = useBestRouteForOutput(routeFrom, routeTo, tradeMode === 'exact-output' && !feeOnTransfer ? requestedAmountOut : undefined);
  const exactOutputBest = outputQuote.bestRoute;
  const amountIn = tradeMode === 'exact-output' ? exactOutputBest?.inputAmount : typedAmountIn;
  const bestRoute = useMemo(() => {
    if (tradeMode !== 'exact-output') return inputQuote.bestRoute;
    if (!exactOutputBest || !requestedAmountOut) return null;
    return {
      route: exactOutputBest.route,
      amountsOut: [exactOutputBest.inputAmount, requestedAmountOut],
      outputAmount: requestedAmountOut,
    };
  }, [tradeMode, inputQuote.bestRoute, exactOutputBest, requestedAmountOut]);
  const allRoutes = tradeMode === 'exact-output' ? outputQuote.allRoutes : inputQuote.allRoutes;
  const allQuotes = inputQuote.allQuotes;
  const isRouteLoading = tradeMode === 'exact-output' ? outputQuote.isLoading : inputQuote.isLoading;
  const hasRoute = tradeMode === 'exact-output' ? outputQuote.hasRoute : inputQuote.hasRoute;

  const swapPath = useMemo(() => {
    if (isWrapUnwrap || !bestRoute) return [];
    return bestRoute.route.path;
  }, [bestRoute, isWrapUnwrap]);

  const amountsOut = bestRoute?.amountsOut;
  const isQuoting = isRouteLoading;
  const isMultiHop = bestRoute ? bestRoute.route.hops > 1 : false;

  // Direct pair for price impact — only fetch for direct (single-hop) swaps
  // For multi-hop, reserves from the first hop don't represent the overall exchange rate
  const directPairToken0 = !isMultiHop && swapPath.length >= 2 ? swapPath[0] : undefined;
  const directPairToken1 = !isMultiHop && swapPath.length >= 2 ? swapPath[1] : undefined;
  const { data: pairAddress, refetch: refetchPair, isLoading: isPairLoading } = useGetPair(
    isWrapUnwrap ? undefined : directPairToken0,
    isWrapUnwrap ? undefined : directPairToken1
  );
  const validPairAddress = pairAddress && pairAddress !== '0x0000000000000000000000000000000000000000' ? pairAddress : undefined;
  const { data: reserves, refetch: refetchReserves, isLoading: isReservesLoading } = usePairReserves(validPairAddress);
  const { token0: pairToken0 } = usePairTokens(validPairAddress);

  const { data: allowance, isLoading: isAllowanceLoading, refetch: refetchAllowance } = useTokenAllowance(
    fromToken && !fromToken.isNative ? (fromToken.address as `0x${string}`) : undefined,
    address,
    C.ROUTER
  );

  const needsApproval = useMemo(() => {
    if (!fromToken || fromToken.isNative || !amountIn || isWrapUnwrap) return false;
    return needsTokenApproval(amountIn, allowance);
  }, [fromToken, allowance, amountIn, isWrapUnwrap]);

  // Check if route has liquidity
  const hasLiquidity = useMemo(() => {
    if (isWrapUnwrap) return true;
    return hasRoute && !!bestRoute;
  }, [hasRoute, bestRoute, isWrapUnwrap]);

  const isPoolDataLoading = isWrapUnwrap ? false : isRouteLoading;

  // Refetch pair and reserves periodically to keep data fresh
  useEffect(() => {
    const interval = setInterval(() => {
      refetchPair();
      if (validPairAddress) refetchReserves();
    }, 10000);
    return () => clearInterval(interval);
  }, [refetchPair, refetchReserves, validPairAddress]);

  // Watch for approval success → auto-proceed to swap
  useEffect(() => {
    if (approveSuccess && approveHash) {
      toast.dismiss('approve');
      toast.success('Token Approved!', {
        description: `${fromToken?.symbol} approved — you can now swap`,
        action: {
          label: 'View TX',
          onClick: () => window.open(`https://testnet.qmsscan.io/tx/${approveHash}`, '_blank'),
        },
      });
      addTransaction({
        hash: approveHash,
        type: 'approve',
        status: 'success',
        details: { fromToken: fromToken?.symbol },
      });
      setTimeout(() => refetchAllowance(), 1500);
    }
  }, [approveSuccess, approveHash, fromToken, refetchAllowance, addTransaction]);

  // Watch for approval errors
  useEffect(() => {
    if (approveError) {
      toast.dismiss('approve');
      const parsed = parseTransactionError(approveError);
      if (parsed.type === 'user_rejected') {
        toast.info(parsed.title, { description: parsed.description });
      } else {
        toast.error('Approval Failed', {
          description: `${parsed.description}\n💡 ${parsed.suggestion}`,
        });
      }
    }
  }, [approveError]);

  // Watch for swap success
  useEffect(() => {
    if (router.isSuccess && router.hash && router.hash !== processedHash) {
      setProcessedHash(router.hash);
      const savedFrom = lastSwapParams?.from ?? fromAmount;
      const savedTo = lastSwapParams?.to ?? toAmount;
      toast.dismiss('swap');
      const savedFromToken = lastSwapParams?.fromToken ?? fromToken;
      const savedToToken = lastSwapParams?.toToken ?? toToken;
      toast.success('Swap Successful! 🔥', {
        description: `Swapped ${savedFrom} ${savedFromToken?.symbol} → ${savedTo} ${savedToToken?.symbol}`,
        action: {
          label: 'View',
          onClick: () => window.open(`https://testnet.qmsscan.io/tx/${router.hash}`, '_blank'),
        },
      });
      addTransaction({
        hash: router.hash,
        type: 'swap',
        status: 'success',
        details: { fromToken: savedFromToken?.symbol, toToken: savedToToken?.symbol, fromAmount: savedFrom, toAmount: savedTo },
      });
      setFromAmount('');
      setToAmount('');
      void refreshWalletBalances(address);
    }
  }, [router.isSuccess, router.hash, processedHash, lastSwapParams, fromAmount, toAmount, fromToken, toToken, addTransaction, refreshWalletBalances, address]);

  // Watch for wrap/unwrap success
  useEffect(() => {
    if (weth.isSuccess && weth.hash && weth.hash !== processedHash) {
      setProcessedHash(weth.hash);
      const savedFrom = lastSwapParams?.from ?? fromAmount;
      const savedTo = lastSwapParams?.to ?? toAmount;
      const savedFromToken = lastSwapParams?.fromToken ?? fromToken;
      const savedToToken = lastSwapParams?.toToken ?? toToken;
      toast.dismiss('swap');
      const action = isWrapping ? 'Wrapped' : 'Unwrapped';
      toast.success(`${action} Successfully! 🔥`, {
        description: `${action} ${savedFrom} ${savedFromToken?.symbol} → ${savedTo} ${savedToToken?.symbol}`,
        action: {
          label: 'View',
          onClick: () => window.open(`https://testnet.qmsscan.io/tx/${weth.hash}`, '_blank'),
        },
      });
      addTransaction({
        hash: weth.hash,
        type: 'swap',
        status: 'success',
        details: { fromToken: savedFromToken?.symbol, toToken: savedToToken?.symbol, fromAmount: savedFrom, toAmount: savedTo },
      });
      setFromAmount('');
      setToAmount('');
      void refreshWalletBalances(address);
    }
  }, [weth.isSuccess, weth.hash, processedHash, lastSwapParams, fromAmount, toAmount, fromToken, toToken, isWrapping, addTransaction, refreshWalletBalances, address]);

  // Watch for errors with decoded revert reasons
  useEffect(() => {
    if (router.error) {
      toast.dismiss('swap');
      const parsed = parseTransactionError(router.error);
      const config = getErrorToastConfig(parsed);
      
      if (parsed.type === 'user_rejected') {
        toast.info(parsed.title, {
          description: parsed.description,
          duration: config.duration,
        });
      } else {
        toast.error(parsed.title, {
          description: `${parsed.description}\n💡 ${parsed.suggestion}`,
          duration: config.duration,
          action: parsed.canRetry && lastSwapParams ? {
            label: 'Retry',
            onClick: () => { void handleSwapRef.current?.(); },
          } : undefined,
        });
      }
    }
  }, [router.error, lastSwapParams]);

  useEffect(() => {
    if (weth.error) {
      toast.dismiss('swap');
      const parsed = parseTransactionError(weth.error);
      const config = getErrorToastConfig(parsed);
      
      if (parsed.type === 'user_rejected') {
        toast.info(parsed.title, {
          description: parsed.description,
          duration: config.duration,
        });
      } else {
        toast.error(parsed.title, {
          description: `${parsed.description}\n💡 ${parsed.suggestion}`,
          duration: config.duration,
          action: parsed.canRetry ? {
            label: 'Retry',
            onClick: () => { void handleSwapRef.current?.(); },
          } : undefined,
        });
      }
    }
  }, [weth.error]);

  // Record pending swap transaction
  useEffect(() => {
    if (router.isPending && router.hash && lastSwapParams) {
      addTransaction({
        hash: router.hash, type: 'swap', status: 'pending',
        details: {
          fromToken: lastSwapParams.fromToken.symbol,
          toToken: lastSwapParams.toToken.symbol,
          fromAmount: lastSwapParams.from,
          toAmount: lastSwapParams.to,
        },
      });
    }
  }, [router.isPending, router.hash, lastSwapParams, addTransaction]);

  // For wrap/unwrap, output = input (1:1 ratio)
  useEffect(() => {
    if (isWrapUnwrap) {
      setToAmount(fromAmount);
      return;
    }
    if (tradeMode === 'exact-output') {
      const quotedInput = exactOutputBest && fromToken
        ? formatUnits(exactOutputBest.inputAmount, fromToken.decimals ?? 18)
        : '';
      if (quotedInput !== fromAmount) setFromAmount(quotedInput);
      return;
    }
    if (isRouteLoading || !amountsOut || amountsOut.length <= 1) {
      setToAmount('');
    } else {
      const outputAmount = formatUnits(amountsOut[amountsOut.length - 1], toToken?.decimals ?? 18);
      setToAmount(outputAmount);
    }
  }, [amountsOut, toToken, fromToken, fromAmount, isWrapUnwrap, isRouteLoading, tradeMode, exactOutputBest]);

  const handleSwapTokens = () => {
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp);
    setFromAmount(toAmount);
    setToAmount(fromAmount);
  };

  const fromBalance = useMemo(() => {
    if (fromToken?.isNative) return nativeBalance ? formatEther(nativeBalance.value) : '0';
    return tokenBalance ? formatUnits(tokenBalance, fromToken?.decimals ?? 18) : '0';
  }, [fromToken, nativeBalance, tokenBalance]);

  const maxSpendableFromBalance = useMemo(() => {
    if (!fromToken?.isNative) return fromBalance;
    try {
      const balanceUnits = parseUnits(fromBalance, fromToken.decimals);
      const reserveUnits = parseUnits(NATIVE_GAS_RESERVE.toString(), fromToken.decimals);
      return formatUnits(balanceUnits > reserveUnits ? balanceUnits - reserveUnits : 0n, fromToken.decimals);
    } catch {
      return '0';
    }
  }, [fromToken, fromBalance]);

  const handleSwap = useCallback(async () => {
    if (!address || !fromToken || !toToken || !fromAmount) return;
    if (cooldown) {
      toast.info('Please wait…', { description: 'Cooldown active to prevent double-submit.' });
      return;
    }

    // Strict pre-transaction validation
    const v = validatePreTx({
      amount: fromAmount,
      decimals: fromToken.decimals,
      balance: fromBalance,
      isNative: fromToken.isNative,
      gasReserve: NATIVE_GAS_RESERVE,
      needsApproval,
      requiredAllowance: amountIn,
      currentAllowance: allowance,
      symbol: fromToken.symbol,
    });
    if (!v.ok) {
      toast.error(v.title || 'Cannot Swap', { description: v.error });
      return;
    }
    if (!isWrapUnwrap && !hasLiquidity) {
      toast.error('No Route', { description: 'No liquidity route available for this pair.' });
      return;
    }

    setCooldown(true);
    setTimeout(() => setCooldown(false), 3000);

    
    const submittedFrom = fromToken;
    const submittedTo = toToken;
    setLastSwapParams({ from: fromAmount, to: toAmount, fromToken: submittedFrom, toToken: submittedTo });
    if (isWrapUnwrap) weth.reset();
    else router.reset();
    
    // Handle wrap/unwrap
    if (isWrapUnwrap) {
      toast.loading(isWrapping ? 'Wrapping QMS...' : 'Unwrapping WQMS...', { id: 'swap' });
      if (isWrapping) {
        weth.deposit(parseEther(fromAmount));
      } else {
        weth.withdraw(parseUnits(fromAmount, 18));
      }
      return;
    }

    if (!amountsOut) return;
    
    toast.loading('Confirming swap...', { id: 'swap' });
    
    const deadline = getSafeDeadline(30);
    const minOutput = calculateMinOutput(amountsOut[amountsOut.length - 1], slippage);
    
    console.log('🔥 Swap params:', { 
      native: fromToken.isNative, 
      path: swapPath.map(p => p.slice(0, 10)), 
      minOutput: minOutput.toString(),
      value: fromToken.isNative ? parseEther(fromAmount).toString() : undefined,
    });

    if (tradeMode === 'exact-output') {
      const amountOut = requestedAmountOut;
      const inputBufferBps = BigInt(Math.ceil(slippage * 100));
      const maxInput = (amountIn! * (10000n + inputBufferBps)) / 10000n;
      if (!amountOut) return;
      if (fromToken.isNative) {
        const ethPath = swapPath[0].toLowerCase() === wethAddress.toLowerCase() ? swapPath : [wethAddress, ...swapPath.slice(1)];
        router.swapETHForExactTokens(amountOut, ethPath, address, deadline, maxInput);
      } else if (toToken.isNative) {
        const ethPath = swapPath[swapPath.length - 1].toLowerCase() === wethAddress.toLowerCase() ? swapPath : [...swapPath.slice(0, -1), wethAddress];
        router.swapTokensForExactETH(amountOut, maxInput, ethPath, address, deadline);
      } else {
        router.swapTokensForExactTokens(amountOut, maxInput, swapPath, address, deadline);
      }
    } else if (fromToken.isNative) {
      const ethPath = swapPath[0].toLowerCase() === wethAddress.toLowerCase() ? swapPath : [wethAddress, ...swapPath.slice(1)];
      if (feeOnTransfer) router.swapExactETHForTokensSupportingFeeOnTransferTokens(minOutput, ethPath, address, deadline, parseEther(fromAmount));
      else router.swapExactETHForTokens(minOutput, ethPath, address, deadline, parseEther(fromAmount));
    } else if (toToken.isNative) {
      const ethPath = swapPath[swapPath.length - 1].toLowerCase() === wethAddress.toLowerCase() ? swapPath : [...swapPath.slice(0, -1), wethAddress];
      if (feeOnTransfer) router.swapExactTokensForETHSupportingFeeOnTransferTokens(amountIn!, minOutput, ethPath, address, deadline);
      else router.swapExactTokensForETH(amountIn!, minOutput, ethPath, address, deadline);
    } else {
      router.swapExactTokensForTokens(amountIn!, minOutput, swapPath, address, deadline, feeOnTransfer);
    }
  }, [address, fromToken, toToken, fromAmount, toAmount, isWrapUnwrap, isWrapping, amountsOut, slippage, swapPath, amountIn, requestedAmountOut, tradeMode, feeOnTransfer, wethAddress, cooldown, fromBalance, needsApproval, allowance, hasLiquidity, router, weth]);

  handleSwapRef.current = handleSwap;

  const handleApprove = async () => {
    if (!fromToken || fromToken.isNative || !amountIn) return;
    const v = validatePreTx({
      amount: fromAmount, decimals: fromToken.decimals, balance: fromBalance,
      isNative: false, symbol: fromToken.symbol,
    });
    if (!v.ok) { toast.error(v.title || 'Cannot Approve', { description: v.error }); return; }
    toast.loading(`Approving ${fromToken.symbol}...`, { id: 'approve' });
    const safeAmount = getSafeApprovalAmount(amountIn);
    approve(fromToken.address as `0x${string}`, C.ROUTER, safeAmount);
  };



  const isLoading = router.isPending || router.isConfirming || weth.isPending || weth.isConfirming;

  // Calculate price impact using reserves with correct token ordering
  // Only use on-chain reserves for single-hop; for multi-hop use AMM estimation
  const reservePair = !isMultiHop && reserves ? [reserves[0], reserves[1]] as [bigint, bigint] : undefined;
  const { priceImpact, severity } = usePriceImpact(
    fromToken,
    toToken,
    fromAmount,
    toAmount,
    reservePair,
    !isMultiHop ? pairToken0 : undefined,
  );

  useEffect(() => {
    if (!autoSlippage) return;
    if (isWrapUnwrap) {
      setSlippage(0.1);
    } else if (priceImpact !== null && priceImpact > 5) {
      setSlippage(Math.min(priceImpact + 2, 49));
    } else if (priceImpact !== null && priceImpact > 2) {
      setSlippage(1.0);
    } else {
      setSlippage(0.5);
    }
  }, [autoSlippage, isWrapUnwrap, priceImpact]);

  // Calculate minimum received
  const minReceived = useMemo(() => {
    if (!toAmount || !toToken) return '0';
    try {
      const outputUnits = parseUnits(toAmount, toToken.decimals);
      const slippageBps = BigInt(Math.round(slippage * 100));
      const minimumUnits = outputUnits * (10_000n - slippageBps) / 10_000n;
      return formatUnits(minimumUnits, toToken.decimals);
    } catch {
      return '0';
    }
  }, [toAmount, toToken, slippage]);

  // Values are WQMS spot estimates, not fiat prices.
  const fromWqmsValue = useMemo(() => {
    if (!fromToken || !fromAmount) return 0;
    return parseFloat(fromAmount) * getPrice(fromToken.address);
  }, [fromToken, fromAmount, getPrice]);

  const toWqmsValue = useMemo(() => {
    if (!toToken || !toAmount) return 0;
    return parseFloat(toAmount) * getPrice(toToken.address);
  }, [toToken, toAmount, getPrice]);

  // High slippage warning
  const isHighImpact = severity === 'high';
  const showImpactWarning = Boolean(fromAmount && toAmount && !isWrapUnwrap && (severity === 'unknown' || (priceImpact !== null && severity !== 'low' && priceImpact > 1)));

  // Rate display
  const rate = useMemo(() => {
    if (!fromAmount || !toAmount || parseFloat(fromAmount) === 0) return null;
    return parseFloat(toAmount) / parseFloat(fromAmount);
  }, [fromAmount, toAmount]);

  return (
    <div className="w-full max-w-[440px] mx-auto">
      {/* Main Card */}
      <div className="relative group">
        {/* Outer glow */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/20 via-secondary/10 to-primary/20 rounded-2xl blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        
        <div className="relative bg-card/90 backdrop-blur-xl border border-border/60 rounded-2xl shadow-2xl overflow-hidden">
          {/* Top gradient line */}
          <div className="h-[2px] bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
          
          <div className="p-4 sm:p-5 space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10">
                  <Flame className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold leading-tight">Swap</h2>
                  {isWrapUnwrap && (
                    <span className="text-[10px] text-primary font-medium">
                      {isWrapping ? 'Wrap Mode' : 'Unwrap Mode'}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {/* Refresh */}
                <motion.button
                  whileHover={{ rotate: 180 }}
                  transition={{ duration: 0.3 }}
                  onClick={() => { refetchPair(); if (validPairAddress) refetchReserves(); if (fromToken && !fromToken.isNative) refetchAllowance(); }}
                  className="p-2 rounded-lg hover:bg-muted/80 transition-colors"
                  title="Refresh prices"
                  aria-label="Refresh prices"
                >
                  <RefreshCw className="w-4 h-4 text-muted-foreground" />
                </motion.button>
                {/* Settings */}
                <motion.button
                  whileHover={{ rotate: 90 }}
                  onClick={() => setShowSettings(!showSettings)}
                  aria-label="Swap settings"
                  aria-expanded={showSettings}
                  className={cn(
                    "p-2 rounded-lg transition-colors",
                    showSettings ? "bg-primary/20 text-primary" : "hover:bg-muted/80 text-muted-foreground"
                  )}
                >
                  <Settings className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Settings Panel */}
            <AnimatePresence>
              {showSettings && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-3 sm:p-4 rounded-xl bg-muted/30 border border-border/40 space-y-3">
                    <div className="flex gap-2" role="group" aria-label="Swap amount mode">
                      <Button size="sm" variant={tradeMode === 'exact-input' ? 'default' : 'outline'} onClick={() => { setTradeMode('exact-input'); setFeeOnTransfer(false); }} className="flex-1">Exact input</Button>
                      <Button size="sm" variant={tradeMode === 'exact-output' ? 'default' : 'outline'} onClick={() => { setTradeMode('exact-output'); setFeeOnTransfer(false); }} className="flex-1">Exact output</Button>
                    </div>
                    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-border/50 px-3 text-sm">
                      <span>Fee-on-transfer token</span>
                      <input type="checkbox" checked={feeOnTransfer} onChange={(event) => { setFeeOnTransfer(event.target.checked); if (event.target.checked) setTradeMode('exact-input'); }} className="size-4 accent-primary" />
                    </label>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Slippage Tolerance</span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => setAutoSlippage(!autoSlippage)}
                          className={cn(
                            "text-[10px] px-2 py-0.5 rounded-full font-medium transition-colors",
                            autoSlippage ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                          )}
                        >
                          <Sparkles className="w-3 h-3 inline mr-0.5" />
                          Auto
                        </button>
                        <button onClick={() => setShowSettings(false)} aria-label="Close settings">
                          <X className="w-4 h-4 text-muted-foreground" />
                        </button>
                      </div>
                    </div>
                    <div className="flex gap-1.5 sm:gap-2">
                      {[0.1, 0.5, 1.0, 3.0].map((s) => (
                        <button
                          key={s}
                          onClick={() => { setSlippage(s); setAutoSlippage(false); }}
                          className={cn(
                            "flex-1 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all",
                            slippage === s && !autoSlippage 
                              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" 
                              : "bg-muted/60 hover:bg-muted/80 text-muted-foreground"
                          )}
                        >
                          {s}%
                        </button>
                      ))}
                      <Input
                        type="number"
                        value={autoSlippage ? '' : slippage}
                        onChange={(e) => { setSlippage(sanitizeSlippage(parseFloat(e.target.value))); setAutoSlippage(false); }}
                        min={0.01}
                        max={50}
                        className="w-16 sm:w-20 text-center text-xs h-9 bg-muted/60 border-border/40"
                        placeholder={autoSlippage ? 'Auto' : '0.5'}
                      />
                    </div>
                    {slippage > 5 && (
                      <p className="text-[10px] text-warning flex items-center gap-1">
                        <Info className="w-3 h-3" /> High slippage may result in unfavorable trade
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* From Token Input */}
            <div className="rounded-xl bg-muted/30 border border-border/40 p-3 sm:p-4 transition-all duration-200 focus-within:border-primary/40 focus-within:bg-muted/40 focus-within:shadow-[0_0_20px_-10px_hsl(var(--primary)/0.3)]">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-muted-foreground font-medium">You Pay</span>
                <button 
                  onClick={() => setFromAmount(maxSpendableFromBalance)}
                  className="text-[10px] sm:text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                >
                  <Wallet className="w-3 h-3" />
                  {fromToken?.isNative ? `${parseFloat(maxSpendableFromBalance).toFixed(4)}` : `${parseFloat(fromBalance).toFixed(4)}`}
                  <span className="text-primary font-medium ml-0.5">MAX</span>
                </button>
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex-1 min-w-0">
                  <Input 
                    type="text"
                    inputMode="decimal"
                    placeholder="0.0" 
                    value={fromAmount}
                    readOnly={tradeMode === 'exact-output'}
                    onChange={(e) => setFromAmount(sanitizeAmountInput(e.target.value, fromToken?.decimals ?? 18))}
                    className="text-xl sm:text-2xl font-bold bg-transparent border-none p-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/30"
                  />
                  {fromWqmsValue > 0 && (
                    <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                      ≈ {fromWqmsValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} WQMS (spot estimate)
                    </p>
                  )}
                </div>
                <TokenSelector selectedToken={fromToken} onSelect={setFromToken} disabledToken={toToken} />
              </div>
              
              {/* Quick percentage buttons */}
              {isConnected && parseFloat(fromBalance) > 0 && (
                <div className="flex gap-1.5 mt-2.5">
                  {[25, 50, 75, 100].map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        try {
                          const sourceBalance = parseUnits(maxSpendableFromBalance, fromToken?.decimals ?? 18);
                          const amount = sourceBalance * BigInt(p) / 100n;
                          setFromAmount(formatUnits(amount, fromToken?.decimals ?? 18));
                        } catch {
                          setFromAmount('');
                        }
                      }}
                      className={cn(
                        "flex-1 py-1 text-[10px] sm:text-xs rounded-md font-medium transition-all",
                        fromAmount && Math.abs(parseFloat(fromAmount) / parseFloat(fromBalance) * 100 - p) < 1
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : "bg-muted/50 text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                      )}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Swap Direction Button */}
            <div className="flex justify-center -my-1.5 relative z-10">
              <motion.button 
                whileHover={{ scale: 1.15 }} 
                whileTap={{ scale: 0.9, rotate: 180 }}
                onClick={handleSwapTokens} 
                aria-label="Swap token direction"
                className="p-2.5 rounded-xl bg-card border-2 border-border/60 hover:border-primary/50 hover:bg-primary/5 transition-all shadow-lg group/swap"
              >
                <ArrowDownUp className="w-4 h-4 text-muted-foreground group-hover/swap:text-primary transition-colors" />
              </motion.button>
            </div>

            {/* To Token Input */}
            <div className="rounded-xl bg-muted/30 border border-border/40 p-3 sm:p-4 transition-all duration-200">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-muted-foreground font-medium">You Receive</span>
                {rate && !isWrapUnwrap && (
                  <span className="text-[10px] text-muted-foreground">
                    1 {fromToken?.symbol} ≈ {rate.toFixed(4)} {toToken?.symbol}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex-1 min-w-0">
                  {isQuoting ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      <span className="text-sm text-muted-foreground">Finding best rate...</span>
                    </div>
                  ) : (
                    <>
                      {tradeMode === 'exact-output' ? (
                        <Input
                          aria-label="Exact amount to receive"
                          inputMode="decimal"
                          value={toAmount}
                          onChange={(event) => setToAmount(sanitizeAmountInput(event.target.value, toToken?.decimals ?? 18))}
                          placeholder="0.0"
                          className="h-auto border-none bg-transparent p-0 text-xl font-bold focus-visible:ring-0 sm:text-2xl"
                        />
                      ) : (
                        <div className={cn("text-xl sm:text-2xl font-bold transition-colors", toAmount ? "text-foreground" : "text-muted-foreground/30")}>
                          {toAmount || '0.0'}
                        </div>
                      )}
                      {toWqmsValue > 0 && (
                        <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                          ≈ {toWqmsValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} WQMS (spot estimate)
                        </p>
                      )}
                    </>
                  )}
                </div>
                <TokenSelector selectedToken={toToken} onSelect={setToToken} disabledToken={fromToken} />
              </div>
            </div>

            {/* Price Impact Warning */}
            <AnimatePresence>
              {showImpactWarning && (
                <PriceImpactWarning priceImpact={priceImpact} severity={severity} />
              )}
            </AnimatePresence>

            {/* Trade Details - Collapsible */}
            {fromAmount && toAmount && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-xl border border-border/30 overflow-hidden"
              >
                <button
                  onClick={() => setShowDetails(!showDetails)}
                  className="w-full flex items-center justify-between p-3 hover:bg-muted/20 transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                    <Info className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      1 {fromToken?.symbol} = <span className="text-foreground font-medium">{rate?.toFixed(4)}</span> {toToken?.symbol}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-medium",
                      severity === 'high' ? 'bg-destructive/10 text-destructive' : 
                      severity === 'medium' ? 'bg-warning/10 text-warning' :
                      severity === 'low' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                    )}>
                      {priceImpact === null ? 'Unavailable' : `${priceImpact.toFixed(2)}%`}
                    </span>
                    <ChevronDown className={cn(
                      "w-3.5 h-3.5 text-muted-foreground transition-transform",
                      showDetails && "rotate-180"
                    )} />
                  </div>
                </button>
                
                <AnimatePresence>
                  {showDetails && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-3 pb-3 space-y-2 border-t border-border/20 pt-2">
                        <DetailRow label="Execution delta (incl. fee)" value={priceImpact === null ? 'Unavailable for this route' : `${priceImpact.toFixed(2)}%`} valueClassName={cn(
                          severity === 'high' ? 'text-destructive' : severity === 'medium' ? 'text-warning' : severity === 'low' ? 'text-success' : 'text-muted-foreground'
                        )} />
                        <DetailRow label="Min. Received" value={`${minReceived} ${toToken?.symbol}`} />
                        <DetailRow 
                          label="Slippage" 
                          value={`${slippage}%`} 
                          extra={autoSlippage ? <span className="text-[9px] px-1 py-0.5 rounded bg-primary/10 text-primary">Auto</span> : undefined}
                        />
                        {bestRoute && (
                          <DetailRow 
                            label="Route" 
                            value={
                              <span className="flex items-center gap-1 flex-wrap justify-end">
                                {bestRoute.route.pathSymbols.map((sym, i) => (
                                  <span key={i} className="flex items-center gap-0.5">
                                    {i > 0 && <span className="text-muted-foreground">→</span>}
                                    <span className={isMultiHop && i > 0 && i < bestRoute.route.pathSymbols.length - 1 ? 'text-primary' : ''}>
                                      {sym}
                                    </span>
                                  </span>
                                ))}
                                {isMultiHop && (
                                  <span className="text-[9px] px-1 py-0.5 rounded bg-primary/10 text-primary ml-1">Multi</span>
                                )}
                              </span>
                            } 
                          />
                        )}
                        <DetailRow label="Network Fee" value="Estimate shown by wallet before signing" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* Route Comparison Panel */}
            {!isWrapUnwrap && fromAmount && bestRoute && allRoutes.length > 1 && (
              <RouteComparison
                bestRoute={bestRoute}
                allRoutes={allRoutes}
                allQuotes={allQuotes}
                toDecimals={toToken?.decimals ?? 18}
                toSymbol={toToken?.symbol || ''}
              />
            )}

            {/* Action Button */}
            <div className="pt-1 space-y-2">
              {!isConnected ? (
                <Button 
                  onClick={() => setShowWalletModal(true)}
                  className="w-full btn-dragon h-12 sm:h-14 text-sm sm:text-base font-semibold rounded-xl"
                >
                  <Wallet className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                  Connect Wallet
                </Button>
              ) : !isCorrectNetwork ? (
                <Button onClick={switchToQMS} className="w-full h-11 sm:h-12 rounded-xl text-sm" variant="destructive">
                  Switch to QMS Network
                </Button>
              ) : needsApproval ? (
                <>
                  {/* Step Indicator */}
                  <div className="flex items-center gap-2 px-1">
                    <div className="flex items-center gap-1.5">
                      <div className={cn(
                        "w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold transition-colors",
                        approveSuccess ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground"
                      )}>
                        {approveSuccess ? <Check className="w-3 h-3" /> : '1'}
                      </div>
                      <span className="text-[10px] sm:text-xs font-medium">Approve</span>
                    </div>
                    <div className="flex-1 h-px bg-border" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold bg-muted text-muted-foreground">
                        2
                      </div>
                      <span className="text-[10px] sm:text-xs text-muted-foreground">Swap</span>
                    </div>
                  </div>
                  <Button 
                    onClick={handleApprove} 
                    className="w-full btn-dragon h-11 sm:h-12 rounded-xl text-sm sticky-cta" 
                    disabled={isApproving || isAllowanceLoading}
                  >
                    {isApproving || isAllowanceLoading ? (
                      <><Loader2 className="w-4 h-4 animate-spin mr-2" /> {isAllowanceLoading ? 'Checking allowance...' : `Approving ${fromToken?.symbol}...`}</>
                    ) : (
                      <>Approve {fromToken?.symbol}</>
                    )}
                  </Button>
                </>
              ) : (
                <Button 
                  onClick={() => setShowConfirm(true)} 
                  className={cn(
                    "w-full h-11 sm:h-12 rounded-xl text-sm font-semibold",
                    isHighImpact ? "bg-destructive hover:bg-destructive/90" : "btn-dragon"
                  )}
                  disabled={
                    !fromAmount || 
                    isLoading || 
                    cooldown ||
                    (!isWrapUnwrap && isPoolDataLoading) || 
                    parseFloat(fromAmount) > parseFloat(maxSpendableFromBalance) || 
                    (!isWrapUnwrap && !hasLiquidity && !isPoolDataLoading) || 
                    (!isWrapUnwrap && !amountsOut && hasLiquidity && !!fromAmount)
                  }
                >
                  {isLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" /> {isWrapUnwrap ? (isWrapping ? 'Wrapping...' : 'Unwrapping...') : 'Swapping...'}</>
                  ) : !fromAmount ? (
                    'Enter Amount'
                  ) : !isWrapUnwrap && isPoolDataLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Finding Route...</>
                  ) : !isWrapUnwrap && !hasLiquidity && !isPoolDataLoading && fromToken && toToken ? (
                    'No Route Found'
                  ) : parseFloat(fromAmount) > parseFloat(maxSpendableFromBalance) ? (
                    <>{fromToken?.isNative ? 'Insufficient QMS' : `Insufficient ${fromToken?.symbol}`}</>
                  ) : isWrapUnwrap ? (
                    <>{isWrapping ? '🔥 Wrap QMS → WQMS' : '🔥 Unwrap WQMS → QMS'}</>
                  ) : isHighImpact ? (
                    '⚠️ Swap Anyway (High Impact)'
                  ) : (
                    <><Zap className="w-4 h-4 mr-1.5" /> Swap {isMultiHop ? '(Multi-hop)' : ''}</>
                  )}
                </Button>
              )}
            </div>

            {/* Transaction Link */}
            {(router.hash || weth.hash) && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <a 
                  href={`https://testnet.qmsscan.io/tx/${router.hash || weth.hash}`} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="flex items-center gap-2 text-xs sm:text-sm text-success justify-center hover:underline py-1"
                >
                  <Check className="w-3.5 h-3.5" /> View transaction <ExternalLink className="w-3 h-3" />
                </a>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Wallet Connect Modal */}
      <WalletConnectModal 
        isOpen={showWalletModal} 
        onClose={() => setShowWalletModal(false)} 
      />

      {/* Swap Confirmation Modal */}
      <SwapConfirmModal
        open={showConfirm}
        onClose={() => {
          setShowConfirm(false);
          setLastSwapParams(null);
        }}
        onConfirm={() => { handleSwap(); }}
        fromToken={lastSwapParams?.fromToken ?? fromToken}
        toToken={lastSwapParams?.toToken ?? toToken}
        fromAmount={lastSwapParams?.from ?? fromAmount}
        toAmount={lastSwapParams?.to ?? toAmount}
        rate={rate}
        minReceived={minReceived}
        slippage={slippage}
        priceImpact={priceImpact}
        severity={severity}
        isWrapUnwrap={isWrapUnwrap}
        isWrapping={isWrapping}
        isProcessing={isLoading}
        txHash={router.hash || weth.hash || undefined}
        isSuccess={!!lastSwapParams && (router.isSuccess || weth.isSuccess) && !isLoading && !!(router.hash || weth.hash)}
        isError={!!lastSwapParams && !!(router.error || weth.error) && !isLoading}
        errorMessage={router.error?.message || weth.error?.message}
      />
    </div>
  );
}

// Detail row component
function DetailRow({ label, value, valueClassName, extra }: { 
  label: string; 
  value: React.ReactNode; 
  valueClassName?: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        {extra}
        <span className={cn("font-medium", valueClassName)}>{value}</span>
      </div>
    </div>
  );
}
