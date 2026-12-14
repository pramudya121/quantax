import { useQuery } from '@tanstack/react-query';
import { decodeFunctionResult, encodeFunctionData, type Address } from 'viem';
import { usePublicClient } from 'wagmi';
import { CONTRACTS_BY_CHAIN, getTokenList } from '@/config/contracts';
import { FACTORY_ABI, MULTICALL_ABI, ROUTER_ABI } from '@/config/abis';
import { getFarmingContract } from '@/config/farming';

export interface ContractHealth {
  deployed: Record<string, boolean | null>;
  pairCount: bigint | null;
  routerWrappedToken: Address | null;
  routerFactory: Address | null;
  multicallVerified: boolean;
  blockNumber: bigint | null;
}

export function useContractHealth(chainId: number) {
  const client = usePublicClient({ chainId });
  const contracts = CONTRACTS_BY_CHAIN[chainId];

  return useQuery({
    queryKey: ['contract-health', chainId],
    enabled: Boolean(client && contracts),
    staleTime: 30_000,
    queryFn: async (): Promise<ContractHealth> => {
      if (!client || !contracts) throw new Error('No contract configuration is available for this network.');

      const deployedAddresses = [
        contracts.FACTORY,
        contracts.ROUTER,
        contracts.WETH,
        contracts.LIBRARY,
        contracts.MULTICALL,
        getFarmingContract(chainId),
        ...getTokenList(chainId).filter((token) => !token.isNative).map((token) => token.address as Address),
      ];
      const deployedEntries = await Promise.all(deployedAddresses.map(async (address) => {
        try {
          const bytecode = await client.getBytecode({ address });
          return [address.toLowerCase(), Boolean(bytecode && bytecode !== '0x')] as const;
        } catch {
          return [address.toLowerCase(), null] as const;
        }
      }));

      const probeCalls = [
        {
          target: contracts.FACTORY,
          callData: encodeFunctionData({ abi: FACTORY_ABI, functionName: 'allPairsLength' }),
        },
        {
          target: contracts.ROUTER,
          callData: encodeFunctionData({ abi: ROUTER_ABI, functionName: 'WETH' }),
        },
        {
          target: contracts.ROUTER,
          callData: encodeFunctionData({ abi: ROUTER_ABI, functionName: 'factory' }),
        },
      ];

      const deployed = Object.fromEntries(deployedEntries);
      let pairCount: bigint | null = null;
      let routerWrappedToken: Address | null = null;
      let routerFactory: Address | null = null;
      let multicallVerified = false;
      let blockNumber: bigint | null = null;

      try {
        const data = encodeFunctionData({
          abi: MULTICALL_ABI,
          functionName: 'aggregate',
          args: [probeCalls],
        });
        const response = await client.call({ to: contracts.MULTICALL, data });
        if (!response.data) throw new Error('Multicall returned no data.');

        const [readBlock, returnData] = decodeFunctionResult({
          abi: MULTICALL_ABI,
          functionName: 'aggregate',
          data: response.data,
        }) as readonly [bigint, readonly `0x${string}`[]];

        if (returnData.length !== probeCalls.length) throw new Error('Multicall returned an incomplete result.');
        pairCount = decodeFunctionResult({
          abi: FACTORY_ABI,
          functionName: 'allPairsLength',
          data: returnData[0],
        }) as bigint;
        routerWrappedToken = decodeFunctionResult({
          abi: ROUTER_ABI,
          functionName: 'WETH',
          data: returnData[1],
        }) as Address;
        if (!Object.hasOwn(deployed, routerWrappedToken.toLowerCase())) {
          try {
            const bytecode = await client.getBytecode({ address: routerWrappedToken });
            deployed[routerWrappedToken.toLowerCase()] = Boolean(bytecode && bytecode !== '0x');
          } catch {
            deployed[routerWrappedToken.toLowerCase()] = null;
          }
        }
        routerFactory = decodeFunctionResult({
          abi: ROUTER_ABI,
          functionName: 'factory',
          data: returnData[2],
        }) as Address;
        blockNumber = readBlock;
        multicallVerified = true;
      } catch {
        // The dashboard reports unavailable reads instead of implying that a contract is healthy.
      }

      return {
        deployed,
        pairCount,
        routerWrappedToken,
        routerFactory,
        multicallVerified,
        blockNumber,
      };
    },
  });
}
