import {
  Vault,
  SettleData,
  tryCatch,
  EncodingUtils,
  State,
  Version,
  feeRegistryAbi_v2,
  SyncMode,
  type AccessMode,
  type TransferMode,
  type Guardrails,
  type Rates,
} from "@lagoon-protocol/v0-core";
import {
  decodeFunctionResult,
  encodeFunctionData,
  getAddress,
  hexToBigInt,
  hexToBool,
  hexToNumber,
  maxUint256,
  numberToHex,
  pad,
  parseAbi,
  type Address,
  type Client,
  type Hex,
} from "viem";
import { vaultAbi_v0_5_0 as vaultAbi } from "@lagoon-protocol/v0-core";

import { GetVault } from "../queries";
import { call, readContract, getStorageAt, getBlock } from "viem/actions";
import type { FetchParameters, GetStorageAtParameters } from "../types";
import {
  fetchBalanceOf,
  fetchName,
  fetchSymbol,
  fetchTotalSupply,
} from "./Token";
import { BlockFetchError, StorageFetchError } from "../errors";
import {
  extractUint8,
  extractUint16,
  extractUint40,
  extractUint128,
  getMappingSlot,
  getStorageSlot,
} from "../utils";
import { fetchOwner } from "./Ownable";

/**
 * Gets vault data including metadata and configuration
 *
 * @param address - Vault contract address
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.)
 *
 * @returns Promise with Vault object containing all vault properties
 *
 * @example
 * const vault = await fetchVault('0x123...', client);
 */
export async function fetchVault(
  address: Address,
  client: Client,
  parameters: FetchParameters = {}
): Promise<Vault> {
  {
    const [vaultResponse, versionResponse, protocolRate, upcomingFeeRates] = await Promise.all([
      tryCatch(
        (async () =>
          (
            await call(client, {
              ...parameters,
              to: address,
              data: encodeFunctionData({
                abi: GetVault.abi,
                functionName: "query",
              }),
              stateOverride: [
                {
                  address,
                  code: GetVault.code,
                },
              ],
            })
          ).data)()
      ),
      tryCatch(
        readContract(client, {
          ...parameters,
          address,
          abi: parseAbi(["function version() returns(string)"]),
          functionName: "version",
        })
      ),
      fetchProtocolRate({ address }, client, parameters),
      fetchUpcomingFeeRates({ address }, client, parameters),
    ]);
    if (vaultResponse.data) {
      const [securityCouncil, superOperator, safeLocked, superOperatorLocked, maxCap, syncMode, isAsyncOnly, accessMode, guardrails, guardrailsActivated, externalSanctionsList, allowHighWaterMarkReset, v100State] = await Promise.all([
        fetchSecurityCouncil({ address }, client, parameters),
        fetchSuperOperator({ address }, client, parameters),
        fetchSafeLocked({ address }, client, parameters),
        fetchSuperOperatorLocked({ address }, client, parameters),
        fetchMaxCap({ address }, client, parameters),
        fetchSyncMode({ address }, client, parameters),
        fetchIsAsyncOnly({ address }, client, parameters),
        fetchAccessMode({ address }, client, parameters),
        fetchGuardrails({ address }, client, parameters),
        fetchGuardrailsActivated({ address }, client, parameters),
        fetchExternalSanctionsList({ address }, client, parameters),
        fetchAllowHighWaterMarkReset({ address }, client, parameters),
        fetchV100State({ address }, client, parameters),
      ]);
      return new Vault({
        address,
        protocolRate,
        upcomingFeeRates,
        version: versionResponse.data ?? Version.v0_2_0,
        securityCouncil,
        superOperator,
        safeLocked,
        superOperatorLocked,
        maxCap,
        syncMode,
        isAsyncOnly,
        accessMode,
        guardrailsActivated,
        guardrailsUpperRate: guardrails.upperRate,
        guardrailsLowerRate: guardrails.lowerRate,
        externalSanctionsList,
        allowHighWaterMarkReset,
        ...v100State,
        ...decodeFunctionResult({
          abi: GetVault.abi,
          functionName: "query",
          data: vaultResponse.data, // raw hex data returned from the call
        }),
      });
    }
  }
  // Fallback in case the rpc node does not support state overrides
  {
    const [
      name,
      symbol,
      totalSupply,
      asset,
      underlyingDecimals,
      totalAssets,
      newTotalAssets,
      epochAndSettleIds,
      pendingSilo,
      wrappedNativeToken,
      decimalsData,
      totalAssetsTimestamps,
      feeRegistry,
      newRatesTimestamp,
      lastFeeTime,
      highWaterMark,
      cooldown,
      feeRates,
      upcomingFeeRates,
      owner,
      pendingOwner,
      whitelistManager,
      feeReceiver,
      safe,
      valuationManager,
      state,
      isWhitelistActivated,
      versionResponse,
      protocolRate,
      securityCouncil,
      superOperator,
      safeLocked,
      superOperatorLocked,
      maxCap,
      syncMode,
      isAsyncOnly,
      accessMode,
      guardrails,
      guardrailsActivated,
      externalSanctionsList,
      allowHighWaterMarkReset,
      v100State,
    ] = await Promise.all([
      fetchName({ address }, client, parameters),
      fetchSymbol({ address }, client, parameters),
      fetchTotalSupply({ address }, client, parameters),
      fetchAsset({ address }, client, parameters),
      fetchUnderlyingDecimals({ address }, client, parameters),
      fetchTotalAssets({ address }, client, parameters),
      fetchNewTotalAssets({ address }, client, parameters),
      fetchEpochAndSettleIds({ address }, client, parameters),
      fetchPendingSilo({ address }, client, parameters),
      fetchWrappedNativeToken({ address }, client, parameters),
      fetchDecimalsData({ address }, client, parameters),
      fetchTotalAssetsTimestamps({ address }, client, parameters),
      fetchFeeRegistry({ address }, client, parameters),
      fetchNewRatesTimestamp({ address }, client, parameters),
      fetchLastFeeTime({ address }, client, parameters),
      fetchHighWaterMark({ address }, client, parameters),
      fetchCooldown({ address }, client, parameters),
      fetchFeeRates({ address }, client, parameters),
      fetchUpcomingFeeRates({ address }, client, parameters),
      fetchOwner({ address }, client, parameters),
      fetchPendingOwner({ address }, client, parameters),
      fetchWhitelistManager({ address }, client, parameters),
      fetchFeeReceiver({ address }, client, parameters),
      fetchSafe({ address }, client, parameters),
      fetchValuationManager({ address }, client, parameters),
      fetchState({ address }, client, parameters),
      fetchIsWhitelistActivated({ address }, client, parameters),
      tryCatch(
        readContract(client, {
          ...parameters,
          address,
          abi: parseAbi(["function version() returns(string)"]),
          functionName: "version",
        })
      ),
      fetchProtocolRate({ address }, client, parameters),
      fetchSecurityCouncil({ address }, client, parameters),
      fetchSuperOperator({ address }, client, parameters),
      fetchSafeLocked({ address }, client, parameters),
      fetchSuperOperatorLocked({ address }, client, parameters),
      fetchMaxCap({ address }, client, parameters),
      fetchSyncMode({ address }, client, parameters),
      fetchIsAsyncOnly({ address }, client, parameters),
      fetchAccessMode({ address }, client, parameters),
      fetchGuardrails({ address }, client, parameters),
      fetchGuardrailsActivated({ address }, client, parameters),
      fetchExternalSanctionsList({ address }, client, parameters),
      fetchAllowHighWaterMarkReset({ address }, client, parameters),
      fetchV100State({ address }, client, parameters),
    ]);
    return new Vault({
      address,
      name,
      symbol,
      totalSupply,
      asset,
      underlyingDecimals,
      totalAssets,
      newTotalAssets,
      ...epochAndSettleIds,
      pendingSilo,
      wrappedNativeToken,
      ...decimalsData,
      ...totalAssetsTimestamps,
      feeRegistry,
      protocolRate,
      newRatesTimestamp,
      lastFeeTime,
      highWaterMark,
      cooldown,
      feeRates,
      upcomingFeeRates,
      owner,
      pendingOwner,
      whitelistManager,
      feeReceiver,
      safe,
      valuationManager,
      state,
      isWhitelistActivated,
      version: versionResponse.data ?? Version.v0_2_0,
      securityCouncil,
      superOperator,
      safeLocked,
      superOperatorLocked,
      maxCap,
      syncMode,
      isAsyncOnly,
      accessMode,
      guardrailsActivated,
      guardrailsUpperRate: guardrails.upperRate,
      guardrailsLowerRate: guardrails.lowerRate,
      externalSanctionsList,
      allowHighWaterMarkReset,
      ...v100State,
    });
  }
}

/**
 * Gets settle data for a specific settlement id
 *
 * @param vault - Object containing vault address
 * @param settleId - Settlement id to query
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.) include revalidate to bypass cache
 *
 * @returns Promise with SettleData object
 *
 * @example
 * const settleData = await fetchSettleData({ address: '0x123...' }, 42, client, { blocknumber: 1 });
 */
export async function fetchSettleData(
  { address }: { address: Address },
  settleId: number,
  client: Client,
  parameters: FetchParameters & { revalidate?: boolean } = { revalidate: false }
): Promise<SettleData> {
  if (parameters.revalidate === false) {
    const { data: settleData } = await tryCatch(
      (async () => SettleData.get(settleId))()
    );
    if (settleData) return settleData;
  }
  delete parameters.revalidate;

  {
    const totalSupplySlot = getMappingSlot(
      getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 4),
      pad(numberToHex(settleId))
    );
    const totalAssetsSlot = getStorageSlot(totalSupplySlot, 1);
    const pendingAssetsSlot = getStorageSlot(totalSupplySlot, 2);
    const pendingSharesSlot = getStorageSlot(totalSupplySlot, 3);
    const feeRatesSlot = getStorageSlot(totalSupplySlot, 4);
    const [totalSupply, totalAssets, pendingAssets, pendingShares, feeRateData] =
      await Promise.all([
        getStorageAt(client, { slot: totalSupplySlot, address, ...parameters }),
        getStorageAt(client, { slot: totalAssetsSlot, address, ...parameters }),
        getStorageAt(client, {
          slot: pendingAssetsSlot,
          address,
          ...parameters,
        }),
        getStorageAt(client, {
          slot: pendingSharesSlot,
          address,
          ...parameters,
        }),
        getStorageAt(client, {
          slot: feeRatesSlot,
          address,
          ...parameters,
        }),
      ]);
    if (!totalSupply) throw new StorageFetchError(totalSupplySlot);
    if (!totalAssets) throw new StorageFetchError(totalAssetsSlot);
    if (!pendingAssets) throw new StorageFetchError(pendingAssetsSlot);
    if (!pendingShares) throw new StorageFetchError(pendingSharesSlot);
    const feeRateValue = feeRateData ? hexToBigInt(feeRateData) : 0n;
    return new SettleData({
      settleId,
      totalSupply,
      totalAssets,
      pendingAssets,
      pendingShares,
      entryFeeRate: extractUint16(feeRateValue, 0),
      exitFeeRate: extractUint16(feeRateValue, 1),
    });
  }
}

/** Reserved request ids of the v1.0.0 standby pools, `type(uint40).max` and `type(uint40).max - 1`. */
export const STANDBY_DEPOSIT_ID = 2 ** 40 - 1;
export const STANDBY_REDEEM_ID = 2 ** 40 - 2;

/** Reads one storage slot as a number. Slots a version does not use read as 0. */
async function readSlot(address: Address, slot: Hex, client: Client, parameters: FetchParameters) {
  const data = await getStorageAt(client, { slot, address, ...parameters });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/** Gets the standby pool totals (v1.0.0). Both are 0 on older vaults. */
export async function fetchStandbyPools(
  { address }: { address: Address },
  client: Client,
  parameters: FetchParameters = {}
) {
  const [assets, shares] = await Promise.all([
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 14), client, parameters),
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 15), client, parameters),
  ]);
  return { assets, shares };
}

/** Gets the pending referenced proposal (v1.0.0). Null when none is pending, and on older vaults. */
export async function fetchReferencedProposal(
  { address }: { address: Address },
  client: Client,
  parameters: FetchParameters = {}
) {
  const [flags, referenceTotalAssets, newTotalAssets] = await Promise.all([
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 12), client, parameters),
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 19), client, parameters),
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 20), client, parameters),
  ]);
  // isTotalAssetsProposedWithReference is byte 2 of slot 12; the two values are stale when it is false
  if (((flags >> 16n) & 1n) === 0n) return null;
  return { referenceTotalAssets, newTotalAssets };
}

/** Gets the state added in v1.0.0, as the `Vault` fields. Reads as the defaults on older vaults. */
export async function fetchV100State(
  { address }: { address: Address },
  client: Client,
  parameters: FetchParameters = {}
) {
  const erc7540 = (index: number) =>
    readSlot(address, getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, index), client, parameters);
  const [flags, minDeposit, standby, pendingReferencedProposal, sanctionsAndTransferMode, liquidityBuffer, liquidityAccount] =
    await Promise.all([
      erc7540(12),
      erc7540(13),
      fetchStandbyPools({ address }, client, parameters),
      fetchReferencedProposal({ address }, client, parameters),
      readSlot(address, getStorageSlot(EncodingUtils.WHITELISTABLE_STORAGE_LOCATION, 3), client, parameters),
      readSlot(address, getStorageSlot(EncodingUtils.UNWIND_STORAGE_LOCATION, 0), client, parameters),
      readSlot(address, getStorageSlot(EncodingUtils.UNWIND_STORAGE_LOCATION, 1), client, parameters),
    ]);
  const toAddress = (value: bigint) => getAddress(numberToHex(value, { size: 20 }));
  return {
    minDeposit,
    standbyAssets: standby.assets,
    standbyShares: standby.shares,
    // slot 12 packs depositCherryPick at byte 3 and redeemCherryPick at byte 4
    depositCherryPick: ((flags >> 24n) & 1n) === 1n,
    redeemCherryPick: ((flags >> 32n) & 1n) === 1n,
    pendingReferencedProposal,
    // transferMode is packed after the 20-byte sanctions list address
    transferMode: Number((sanctionsAndTransferMode >> 160n) & 0xffn) as TransferMode,
    liquidityBuffer: toAddress(liquidityBuffer),
    liquidityAccount: toAddress(liquidityAccount),
  };
}

/** Gets the epochs at which a controller's standby requests were opened (v1.0.0). */
export async function fetchStandbyEpochIds(
  { address }: { address: Address },
  userAddress: Address,
  client: Client,
  parameters: FetchParameters = {}
) {
  const slotOf = (index: number) =>
    getMappingSlot(getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, index), pad(userAddress));
  const [depositEpochId, redeemEpochId] = await Promise.all([
    readSlot(address, slotOf(16), client, parameters),
    readSlot(address, slotOf(17), client, parameters),
  ]);
  return { depositEpochId: Number(depositEpochId), redeemEpochId: Number(redeemEpochId) };
}

/**
 * Gets pending asset amounts to be deposited for a specific settlement. If no valuation
 * has been proposed, we will return the pending silo assets, without the standby pool.
 *
 * @param vault - Vault object with address, pendingSilo, and asset
 * @param settleId - Settlement id to query
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.) include revalidate to bypass cache
 *
 * @returns Promise with pending asset balance
 *
 * @example
 * const pendingAssets = await fetchPendingSettlementAssets(vault, 42, client, { blocknumber: 1 });
 */
export async function fetchPendingSettlementAssets(
  {
    address,
    pendingSilo,
    asset,
  }: {
    address: Address;
    pendingSilo: Address;
    asset: Address;
  },
  settleId: number,
  client: Client,
  parameters: FetchParameters & { revalidate?: boolean } = { revalidate: false }
) {
  const [settleData, pendingSiloAssets, newTotalAssets, referencedProposal, standby] = await Promise.all([
    fetchSettleData({ address }, settleId, client, parameters),
    fetchBalanceOf({ address: asset }, pendingSilo, client, parameters),
    fetchNewTotalAssets({ address }, client, parameters),
    fetchReferencedProposal({ address }, client, parameters),
    fetchStandbyPools({ address }, client, parameters),
  ]);
  if (newTotalAssets === maxUint256 && referencedProposal === null) return pendingSiloAssets - standby.assets;
  return settleData.pendingAssets;
}

/**
 * Gets pending share amounts to be redeemed for a specific settlement. If no valuation
 * has been proposed, we will return the pending silo shares, without the standby pool.
 *
 * @param vault - Vault object with address and pendingSilo
 * @param settleId - Settlement id to query
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.) include revalidate to bypass cache
 *
 * @returns Promise with pending share balance
 *
 * @example
 * const pendingShares = await fetchPendingShares(vault, 42, client, { blocknumber: 1 });
 */
export async function fetchPendingSettlementShares(
  {
    address,
    pendingSilo,
  }: {
    address: Address;
    pendingSilo: Address;
  },
  settleId: number,
  client: Client,
  parameters: FetchParameters & { revalidate?: boolean } = { revalidate: false }
) {
  const [settleData, pendingSiloShares, newTotalAssets, referencedProposal, standby] = await Promise.all([
    fetchSettleData({ address }, settleId, client, parameters),
    fetchBalanceOf({ address }, pendingSilo, client, parameters),
    fetchNewTotalAssets({ address }, client, parameters),
    fetchReferencedProposal({ address }, client, parameters),
    fetchStandbyPools({ address }, client, parameters),
  ]);
  if (newTotalAssets === maxUint256 && referencedProposal === null) return pendingSiloShares - standby.shares;
  return settleData.pendingShares;
}

/**
 * Gets both pending assets to be deposited and shares to be redeemed for deposit and redeem settlements
 *
 * @param vault - Vault object with settlement ids and addresses
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.) include revalidate to bypass cache
 *
 * @returns Promise with {pendingAssets, pendingShares}
 *
 * @example
 * const {pendingAssets, pendingShares} = await fetchPendings(vault, client, { blocknumber: 1 });
 */
export async function fetchPendingSettlement(
  {
    depositSettleId,
    redeemSettleId,
    ...vault
  }: {
    address: Address;
    pendingSilo: Address;
    asset: Address;
    depositSettleId: number;
    redeemSettleId: number;
  },
  client: Client,
  parameters: FetchParameters & { revalidate?: boolean } = { revalidate: false }
) {
  const [assets, shares] = await Promise.all([
    fetchPendingSettlementAssets(vault, depositSettleId, client, parameters),
    fetchPendingSettlementShares(vault, redeemSettleId, client, parameters),
  ]);
  return { assets, shares };
}

/**
 * Gets pending silo balances for shares and assets
 *
 * @param vault - Vault object with pendingSilo, address, and asset
 * @param client - Viem client
 * @param parameters - Optional fetch parameters (block number, state overrides, etc.)
 *
 * @returns Promise with {shares, assets} balances
 *
 * @example
 * const {shares, assets} = await fetchPendingSiloBalances(vault, client, { blocknumber: 1 });
 */
export async function fetchPendingSiloBalances(
  {
    address,
    pendingSilo,
    asset,
  }: {
    address: Address;
    asset: Address;
    pendingSilo: Address;
  },
  client: Client,
  parameters: FetchParameters = {}
) {
  const [shares, assets] = await Promise.all([
    fetchBalanceOf({ address }, pendingSilo, client, parameters),
    fetchBalanceOf({ address: asset }, pendingSilo, client, parameters),
  ]);
  return { shares, assets };
}

/**
 * Gets total assets from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with total assets as bigint
 */
export async function fetchTotalAssets(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets new total assets from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with new total assets as bigint
 */
export async function fetchNewTotalAssets(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 1),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets epoch and settlement id from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with epoch and settlement id object
 */
export async function fetchEpochAndSettleIds(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<{
  depositEpochId: number;
  depositSettleId: number;
  lastDepositEpochIdSettled: number;
  redeemEpochId: number;
  redeemSettleId: number;
  lastRedeemEpochIdSettled: number;
}> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 2),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  const value = hexToBigInt(data);
  const depositEpochId = extractUint40(value, 0);
  const depositSettleId = extractUint40(value, 1);
  const lastDepositEpochIdSettled = extractUint40(value, 2);
  const redeemEpochId = extractUint40(value, 3);
  const redeemSettleId = extractUint40(value, 4);
  const lastRedeemEpochIdSettled = extractUint40(value, 5);
  return {
    depositEpochId,
    depositSettleId,
    lastDepositEpochIdSettled,
    redeemEpochId,
    redeemSettleId,
    lastRedeemEpochIdSettled,
  };
}

/**
 * Gets last deposit request ID for a user
 * @param address - Contract address
 * @param userAddress - User's address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with last deposit request id
 */
export async function fetchLastDepositRequestId(
  { address }: { address: Address },
  userAddress: Address,
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<number> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 5),
    ...restParams
  } = params;
  const lastDepositRequestIdSlot = getMappingSlot(slot, pad(userAddress));
  const data = await getStorageAt(client, {
    slot: lastDepositRequestIdSlot,
    address,
    ...restParams,
  });
  if (!data) throw new StorageFetchError(slot);
  return hexToNumber(data);
}

/**
 * Gets last redeem request ID for a user
 * @param address - Contract address
 * @param userAddress - User's address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with last redeem request id
 */
export async function fetchLastRedeemRequestId(
  { address }: { address: Address },
  userAddress: Address,
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<number> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 6),
    ...restParams
  } = params;
  const lastRedeemRequestIdSlot = getMappingSlot(slot, pad(userAddress));
  const data = await getStorageAt(client, {
    slot: lastRedeemRequestIdSlot,
    address,
    ...restParams,
  });
  if (!data) throw new StorageFetchError(slot);
  return hexToNumber(data);
}

/**
 * Checks if an address is an operator for a controller
 * @param address - Contract address
 * @param controller - Controller address
 * @param operator - Operator address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with operator status as boolean
 */
export async function fetchIsOperator(
  { address }: { address: Address },
  controller: Address,
  operator: Address,
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  if (operator === controller) return true;
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 7),
    ...restParams
  } = params;
  const controllerSlot = getMappingSlot(slot, pad(controller));
  const operatorSlot = getMappingSlot(controllerSlot, pad(operator));
  const data = await getStorageAt(client, {
    slot: operatorSlot,
    address,
    ...restParams,
  });
  if (!data) throw new StorageFetchError(slot);
  return hexToBool(data);
}

/**
 * Gets pending silo address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with pending silo address
 */
export async function fetchPendingSilo(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 8),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets wrapped native token address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with wrapped native token address
 */
export async function fetchWrappedNativeToken(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 9),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets decimals and decimals offset from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with { decimals, decimalsOffset }
 */
export async function fetchDecimalsData(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<{ decimals: number; decimalsOffset: number }> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 9),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  const value = hexToBigInt(data);
  const decimals = extractUint8(value, 20);
  const decimalsOffset = extractUint8(value, 21);
  return { decimals, decimalsOffset };
}

/**
 * Gets total assets timestamps from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with { totalAssetsExpiration, totalAssetsLifespan }
 */
export async function fetchTotalAssetsTimestamps(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<{
  totalAssetsExpiration: bigint;
  totalAssetsLifespan: bigint;
}> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 10),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  const value = hexToBigInt(data);
  // The struct declares the expiration first, so it sits in the low 128 bits.
  const totalAssetsExpiration = extractUint128(value, 0);
  const totalAssetsLifespan = extractUint128(value, 1);
  return { totalAssetsExpiration, totalAssetsLifespan };
}

/**
 * Gets underlying asset address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with asset address
 */
export async function fetchAsset(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC4626_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets underlying decimals from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with underlying decimals number
 */
export async function fetchUnderlyingDecimals(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<number> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC4626_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  const value = hexToBigInt(data);
  return extractUint8(value, 20);
}

/**
 * Gets fee registry address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with fee registry address
 */
export async function fetchFeeRegistry(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets the timestamp at which the new rates will be applied
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with total assets as bigint
 */
export async function fetchNewRatesTimestamp(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 1),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets the timestamp of the last fee calculation, used to compute management fees
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with last fee time bigint
 */
export async function fetchLastFeeTime(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 2),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets the highest price per share ever reached, performance fees are taken when the price per share is above this value
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with high-water mark bigint
 */
export async function fetchHighWaterMark(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 3),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets the time to wait before applying new rates
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with cooldown bigint
 */
export async function fetchCooldown(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 4),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/**
 * Gets the current fee rates
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with { managementRate: number, performanceRate: number }
 */
export async function fetchFeeRates(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Rates> {
  const [newRatesTimestamp, block] = await Promise.all([
    fetchNewRatesTimestamp({ address }, client, params),
    getBlock(client, params),
  ]);
  if (!block) throw new BlockFetchError(params.blockNumber ?? params.blockTag);
  const {
    slot = newRatesTimestamp <= block.timestamp
      ? getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 5) // rates slot
      : getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 6), // old rate slot
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  const value = hexToBigInt(data);
  return {
    managementRate: extractUint16(value, 0),
    performanceRate: extractUint16(value, 1),
    entryRate: extractUint16(value, 2),
    exitRate: extractUint16(value, 3),
    haircutRate: extractUint16(value, 4),
  };
}

/**
 * Gets the upcoming fee rates if they differ from current rates
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with { managementRate: number, performanceRate: number } or null if no upcoming changes
 */
export async function fetchUpcomingFeeRates(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Rates | null> {
  const [newRatesTimestamp, block] = await Promise.all([
    fetchNewRatesTimestamp({ address }, client, params),
    getBlock(client, params),
  ]);

  if (!block) throw new BlockFetchError(params.blockNumber ?? params.blockTag);

  if (newRatesTimestamp <= block.timestamp) return null;

  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 5),
    ...restParams
  } = params;

  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);

  const value = hexToBigInt(data);
  return {
    managementRate: extractUint16(value, 0),
    performanceRate: extractUint16(value, 1),
    entryRate: extractUint16(value, 2),
    exitRate: extractUint16(value, 3),
    haircutRate: extractUint16(value, 4),
  };
}


export async function fetchProtocolRate(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const feeRegistry = await fetchFeeRegistry({ address }, client, params)
  const protocolRate = await readContract(client, {
    ...params,
    address: feeRegistry,
    abi: feeRegistryAbi_v2,
    functionName: "protocolRate",
    args: [address]
  })
  return protocolRate;
}

/**
 * Gets pending admin address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with pending owner address
 */
export async function fetchPendingOwner(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(
      EncodingUtils.OWNABLE_2_STEP_UPGRADEABLE_STORAGE_LOCATION,
      0
    ),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets white-list manager address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with white-list manager address
 */
export async function fetchWhitelistManager(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets fee receiver address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with fee receiver address
 */
export async function fetchFeeReceiver(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 1),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets safe address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with safe address
 */
export async function fetchSafe(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 2),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets valuation manager address from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with valuation manager address
 */
export async function fetchValuationManager(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 4),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * @param address - Contract address
 * Gets state of the vault (open | closing | closed)
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise State enum
 */
export async function fetchState(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<State> {
  const {
    slot = getStorageSlot(EncodingUtils.VAULT_STORAGE_LOCATION, 0),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToNumber(data);
}

/**
 * Gets wether the whitelist is activated or not from contract storage
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise boolean
 */
export async function fetchIsWhitelistActivated(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.WHITELISTABLE_STORAGE_LOCATION, 1),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBool(data);
}

/**
 * Gets the max deposit cap from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with max cap as bigint
 */
export async function fetchMaxCap(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<bigint> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 11),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBigInt(data);
}

/** Gets the sync mode (v0.6.0+): byte 0 of ERC7540 slot 12. Older vaults read as Both. */
export async function fetchSyncMode(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<SyncMode> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 12),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return Number(hexToBigInt(data) & 0xffn) as SyncMode;
}

/** Gets whether the sync mode allows synchronous redeem (v0.6.0+). The valuation must also not be expired. */
export async function fetchIsSyncRedeemAllowed(
  vault: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const mode = await fetchSyncMode(vault, client, params);
  return mode === SyncMode.Both || mode === SyncMode.SyncRedeem;
}

/**
 * Gets whether async-only mode is activated (v0.6.0+)
 * Packed at byte offset 1 in ERC7540 slot 12 alongside syncMode (byte 0)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with boolean
 */
export async function fetchIsAsyncOnly(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.ERC7540_STORAGE_LOCATION, 12),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return ((hexToBigInt(data) >> 8n) & 1n) !== 0n;
}

/**
 * Gets whether the safe can reset the high water mark (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with boolean
 */
export async function fetchAllowHighWaterMarkReset(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.FEE_MANAGER_STORAGE_LOCATION, 7),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBool(data);
}

/**
 * Gets security council address from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with security council address
 */
export async function fetchSecurityCouncil(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 5),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets super operator address from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with super operator address
 */
export async function fetchSuperOperator(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 6),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Gets whether the safe address update is permanently locked (v0.6.0+)
 * Packed at byte offset 0 in Roles slot 7 alongside superOperatorLocked (byte 1)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with boolean
 */
export async function fetchSafeLocked(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 7),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return (hexToBigInt(data) & 1n) !== 0n;
}

/**
 * Gets whether the super operator update is permanently locked (v0.6.0+)
 * Packed at byte offset 1 in Roles slot 7 alongside safeLocked (byte 0)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with boolean
 */
export async function fetchSuperOperatorLocked(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.ROLES_STORAGE_LOCATION, 7),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return ((hexToBigInt(data) >> 8n) & 1n) !== 0n;
}

/**
 * Gets access mode from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with AccessMode enum value
 */
export async function fetchAccessMode(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<AccessMode> {
  const {
    slot = getStorageSlot(EncodingUtils.WHITELISTABLE_STORAGE_LOCATION, 1),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToNumber(data) as AccessMode;
}

/**
 * Gets guardrails (upper and lower rates) from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with Guardrails object containing upperRate (uint256) and lowerRate (int256, signed)
 */
export async function fetchGuardrails(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Guardrails> {
  const upperRateSlot = getStorageSlot(EncodingUtils.GUARDRAILS_MANAGER_STORAGE_LOCATION, 0);
  const lowerRateSlot = getStorageSlot(EncodingUtils.GUARDRAILS_MANAGER_STORAGE_LOCATION, 1);
  const [upperRateData, lowerRateData] = await Promise.all([
    getStorageAt(client, { slot: upperRateSlot, address, ...params }),
    getStorageAt(client, { slot: lowerRateSlot, address, ...params }),
  ]);
  if (!upperRateData) throw new StorageFetchError(upperRateSlot);
  if (!lowerRateData) throw new StorageFetchError(lowerRateSlot);
  // lowerRate is int256 (signed) — interpret as two's complement
  const lowerRateUnsigned = hexToBigInt(lowerRateData);
  const MAX_INT256 = (1n << 255n) - 1n;
  const lowerRate = lowerRateUnsigned > MAX_INT256
    ? lowerRateUnsigned - (1n << 256n)
    : lowerRateUnsigned;
  return {
    upperRate: hexToBigInt(upperRateData),
    lowerRate,
  };
}

/**
 * Gets whether guardrails are activated from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with boolean
 */
export async function fetchGuardrailsActivated(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<boolean> {
  const {
    slot = getStorageSlot(EncodingUtils.GUARDRAILS_MANAGER_STORAGE_LOCATION, 2),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return hexToBool(data);
}

/**
 * Gets external sanctions list address from contract storage (v0.6.0+)
 * @param address - Contract address
 * @param client - Viem client
 * @param params - Storage parameters including slot
 * @returns Promise with external sanctions list address
 */
export async function fetchExternalSanctionsList(
  { address }: { address: Address },
  client: Client,
  params: GetStorageAtParameters = {}
): Promise<Address> {
  const {
    slot = getStorageSlot(EncodingUtils.WHITELISTABLE_STORAGE_LOCATION, 3),
    ...restParams
  } = params;
  const data = await getStorageAt(client, { slot, address, ...restParams });
  if (!data) throw new StorageFetchError(slot);
  return getAddress(`0x${data.slice(-40)}`);
}

/**
 * Converts shares to assets
 * @param shares - Shares to convert
 * @param vault - Vault contract address
 * @param client - Viem client
 * @param parameters - Additional fetch parameters
 * @returns Promise with assets
 */
export async function convertToAssets(
  { shares, epochId }: { shares: bigint, epochId?: bigint },
  vault: Address,
  client: Client,
  parameters: FetchParameters = {}
): Promise<bigint> {
  return readContract(client, {
    ...parameters,
    address: vault,
    abi: vaultAbi,
    functionName: "convertToAssets",
    args: epochId ? [shares, epochId] : [shares]
  });
}

/**
 * Converts assets to shares
 * @param assets - Assets to convert
 * @param vault - Vault contract address
 * @param client - Viem client
 * @param parameters - Additional fetch parameters
 * @returns Promise with shares
 */
export async function convertToShares(
  { assets, epochId }: { assets: bigint, epochId?: bigint },
  vault: Address,
  client: Client,
  parameters: FetchParameters = {}
): Promise<bigint> {
  return readContract(client, {
    ...parameters,
    address: vault,
    abi: vaultAbi,
    functionName: "convertToShares",
    args: epochId ? [assets, epochId] : [assets]
  });
}
