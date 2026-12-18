import {
  vaultAbi_v0_2_0,
  vaultAbi_v0_3_0,
  vaultAbi_v0_4_0,
  vaultAbi_v0_5_0,
  vaultAbi_v0_5_1,
  vaultAbi_v0_6_0,
  vaultAbi_v1_0_0,
} from "../constants/abis";
import { type RoundingDirection } from "../math";
import { type IToken, Token } from "../token/Token";
import { type Address, type BigIntish } from "../types";
import { VaultUtils } from "./VaultUtils";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export enum Version {
  v1_0_0 = "v1.0.0",
  v0_6_0 = "v0.6.0",
  v0_5_1 = "v0.5.1",
  v0_5_0 = "v0.5.0",
  v0_4_0 = "v0.4.0",
  v0_3_0 = "v0.3.0",
  v0_2_0 = "v0.2.0",
  v0_1_0 = "v0.1.0",
}

export const LATEST_VERSION = Version.v1_0_0;

export type VersionOrLatest = Version | "latest";

export function resolveVersion(version: VersionOrLatest): Version {
  return version === "latest" ? LATEST_VERSION : version;
}

export function isValidVersion(version: string): version is Version {
  switch (version) {
    case Version.v1_0_0:
    case Version.v0_6_0:
    case Version.v0_5_1:
    case Version.v0_5_0:
    case Version.v0_4_0:
    case Version.v0_3_0:
    case Version.v0_2_0:
    case Version.v0_1_0:
      return true;
    default:
      return false;
  }
}

export enum State {
  Open,
  Closing,
  Closed,
}

export enum AccessMode {
  Blacklist = 0,
  Whitelist = 1,
}

/** Which synchronous operations the vault allows (v0.6.0+) — mirrors `SyncMode` in `primitives/Enums.sol`. */
export enum SyncMode {
  Both = 0,
  SyncDeposit = 1,
  SyncRedeem = 2,
  None = 3,
}

/** Who can receive shares in a transfer — mirrors `TransferMode` in `primitives/Enums.sol`. */
export enum TransferMode {
  Unrestricted = 0,
  AllowedOnly = 1,
  Disabled = 2,
}

/** What a v1.0.0 `settle` call settles — mirrors `SettleMode` in `primitives/Enums.sol`. */
export enum SettleMode {
  None = 0,
  Deposit = 1,
  Redeem = 2,
  Both = 3,
}

/** A standby deposit request to include in a settlement, in assets. */
export interface DepositPick {
  controller: Address;
  assets: bigint;
}

/** A standby redeem request to include in a settlement, in shares. */
export interface RedeemPick {
  controller: Address;
  shares: bigint;
}

/** A valuation proposed against a reference, waiting to be settled (v1.0.0). */
export interface ReferencedProposal {
  referenceTotalAssets: bigint;
  newTotalAssets: bigint;
}

export enum FeeType {
  Management = 0,
  Performance = 1,
  Entry = 2,
  Exit = 3,
}

export interface Guardrails {
  upperRate: bigint;
  lowerRate: bigint;
}

export interface Rates {
  managementRate: number;
  performanceRate: number;
  entryRate?: number;
  exitRate?: number;
  haircutRate?: number;
}

/**
 * v0.5.x vault `initialize` payload — mirrors `InitStruct` in
 * `lagoon-v0/src/v0.5.1/Vault.sol`. Field order is part of the ABI
 * encoding contract and must not be reordered.
 */
export interface InitStruct {
  underlying: Address;
  name: string;
  symbol: string;
  safe: Address;
  whitelistManager: Address;
  valuationManager: Address;
  admin: Address;
  feeReceiver: Address;
  managementRate: number;
  performanceRate: number;
  enableWhitelist: boolean;
  rateUpdateCooldown: bigint;
}

/**
 * v0.6.0 vault `initialize` payload — mirrors `InitStruct` in
 * `lagoon-v0/src/v0.6.0/vault/Vault-v0.6.0.sol`. Field order is part of
 * the ABI encoding contract and must not be reordered.
 */
export interface InitStruct_v0_6_0 {
  underlying: Address;
  name: string;
  symbol: string;
  safe: Address;
  whitelistManager: Address;
  valuationManager: Address;
  admin: Address;
  feeReceiver: Address;
  managementRate: number;
  performanceRate: number;
  accessMode: AccessMode;
  entryRate: number;
  exitRate: number;
  haircutRate: number;
  securityCouncil: Address;
  externalSanctionsList: Address;
  initialTotalAssets: bigint;
  superOperator: Address;
  allowHighWaterMarkReset: boolean;
}

export interface IVault extends IToken {
  asset: Address;
  underlyingDecimals: number;
  owner: Address;
  pendingOwner: Address;
  whitelistManager: Address;
  feeReceiver: Address;
  safe: Address;
  feeRegistry: Address;
  valuationManager: Address;
  newRatesTimestamp: bigint;
  lastFeeTime: bigint;
  highWaterMark: bigint;
  cooldown?: bigint;
  feeRates: Rates;
  upcomingFeeRates: Rates | null;
  totalAssets: bigint;
  newTotalAssets: bigint;
  depositEpochId: number;
  depositSettleId: number;
  lastDepositEpochIdSettled: number;
  redeemEpochId: number;
  redeemSettleId: number;
  lastRedeemEpochIdSettled: number;
  pendingSilo: Address;
  wrappedNativeToken: Address;
  decimals: number;
  decimalsOffset: number;
  totalAssetsExpiration: bigint;
  totalAssetsLifespan: bigint;
  state: State;
  isWhitelistActivated: boolean;
  version: VersionOrLatest;
  protocolRate: bigint;
  securityCouncil?: Address;
  superOperator?: Address;
  safeLocked?: boolean;
  superOperatorLocked?: boolean;
  maxCap?: bigint;
  syncMode?: SyncMode;
  isSyncRedeemAllowed?: boolean;
  isAsyncOnly?: boolean;
  accessMode?: AccessMode;
  guardrailsActivated?: boolean;
  guardrailsUpperRate?: bigint;
  guardrailsLowerRate?: bigint;
  externalSanctionsList?: Address;
  allowHighWaterMarkReset?: boolean;
  minDeposit?: bigint;
  standbyAssets?: bigint;
  standbyShares?: bigint;
  depositCherryPick?: boolean;
  redeemCherryPick?: boolean;
  pendingReferencedProposal?: ReferencedProposal | null;
  transferMode?: TransferMode;
  liquidityBuffer?: Address;
  liquidityAccount?: Address;
}

export class Vault extends Token implements IVault {
  /// ERC4626 Storage ///

  /** The underlying token address */
  public readonly asset: Address;

  /** The underlying token decimals */
  public readonly underlyingDecimals: number;

  /// ERC7540Storage ///

  /** The ERC4626 total assets */
  public readonly totalAssets: bigint;

  /** The new valuation proposed for the next settlement */
  public readonly newTotalAssets: bigint;

  /**
   * The current deposit epoch ID
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly depositEpochId: number;

  /**
   * The current deposit settle ID
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly depositSettleId: number;

  /**
   * The last deposit epoch ID settled
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly lastDepositEpochIdSettled: number;

  /**
   * The current redeem epoch ID
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly redeemEpochId: number;

  /**
   * The current redeem settle ID
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly redeemSettleId: number;

  /**
   * The last redeem epoch ID settled
   *
   * @see [Key Data Structures and Epoch Mechanism](https://docs.lagoon.finance/developer-hub/key-data-structures-and-epoch-mechanism)
   */
  public readonly lastRedeemEpochIdSettled: number;

  /**
   * The pending silo is a utility contract deployed at the creation of the vault to store the pending assets of the requests.
   * It is used to simplify the vault’s internal accountability. It is also used for redemptions requests.
   */
  public readonly pendingSilo: Address;

  /**
   * The wrapped native token. (WETH for ethereum)
   * If the underlying token is equal to this address, native token deposits are allowed
   */
  public readonly wrappedNativeToken: Address;

  /** The decimals offset */
  public readonly decimalsOffset: number;

  /**
   * Unix timestamp (in seconds since epoch) when the cached totalAssets value expires.
   * When this timestamp is reached, the vault will transition from synchronous to
   * asynchronous mode.
   *
   * @example
   * // If current time is 1735689600 (Jan 1, 2025 00:00:00 UTC) and lifespan is 3600 seconds
   * // totalAssetsExpiration would be 1735693200 (Jan 1, 2025 01:00:00 UTC)
   */
  public readonly totalAssetsExpiration: bigint;

  /**
   * The duration (in seconds) that cached totalAssets remain valid before expiring.
   * This determines how long the vault operates in synchronous mode before switching
   * to asynchronous mode.
   *
   * @example 3600n // 1 hour lifespan
   */
  public readonly totalAssetsLifespan: bigint;

  /// FeeManager storage ///

  /** The protocol registry contract address used to read the protocol rates */
  public readonly feeRegistry: Address;

  /** The timestamp at which the new rates will be applied */
  public readonly newRatesTimestamp: bigint;

  /** The timestamp of the last fee calculation, used to compute management fees */
  public readonly lastFeeTime: bigint;

  /** The highest price per share ever reached, performance fees are taken when the price per share is above this value */
  public readonly highWaterMark: bigint;

  /** The time to wait before applying new rates */
  public readonly cooldown: bigint;

  /** The current fee rates */
  public readonly feeRates: Rates;

  /** The upcoming fee rates if they differ from current rates */
  public readonly upcomingFeeRates: Rates | null;

  /** The current protocol rate */
  public readonly protocolRate: bigint;

  /// Ownable storage ///

  /** The vault admin */
  public readonly owner: Address;

  /// Ownable2Step storage ///

  /** The next vault admin if ownership is accepted */
  public readonly pendingOwner: Address;

  // Roles storage
  /**
   * The address responsible for managing the whitelist of permissioned vaults.
   * This address has the authority to add or remove addresses from the whitelist.
   */
  public readonly whitelistManager: Address;

  /**
   * The address that will receive the fees generated by the vault.
   * All fees collected from vault operations will be sent to this address.
   */
  public readonly feeReceiver: Address;

  /**
   * The fund custody contract address associated with this lagoon vault.
   * This address will receive the assets of the vault and can settle deposits and redeems.
   */
  public readonly safe: Address;

  /**
   * The address responsible for updating the newTotalAssets value of the vault.
   * This address manages the valuation calculations for the vault's assets.
   */
  public readonly valuationManager: Address;

  /// Vault storage ///
  /*
   * Current vault state (open, closing or closed)
   */
  public readonly state: State;

  /// Whitelistable storage ///
  /*
   * Whether this vault is permissioned (deposit / withdraw restricted to certain addresses) or not
   */
  public readonly isWhitelistActivated: boolean;

  /** The access mode of the vault (Blacklist or Whitelist) */
  public readonly accessMode: AccessMode;

  /** The external sanctions list address */
  public readonly externalSanctionsList: Address;

  /// Roles storage (v0.6.0+) ///

  /** The security council address */
  public readonly securityCouncil: Address;

  /** The super operator address */
  public readonly superOperator: Address;

  /** Whether the safe address update is permanently locked */
  public readonly safeLocked: boolean;

  /** Whether the super operator update is permanently locked */
  public readonly superOperatorLocked: boolean;

  /// ERC7540 storage (v0.6.0+) ///

  /** The maximum deposit cap */
  public readonly maxCap: bigint;

  /** Which synchronous operations are allowed (v0.6.0+) */
  public readonly syncMode: SyncMode;

  /** Whether the sync mode allows synchronous redeem. The valuation must also not be expired, see totalAssetsExpiration */
  public readonly isSyncRedeemAllowed: boolean;

  /** Whether async-only mode is activated (one-way, irreversible) */
  public readonly isAsyncOnly: boolean;

  /// GuardrailsManager storage (v0.6.0+) ///

  /** Whether guardrails are activated */
  public readonly guardrailsActivated: boolean;

  /** The guardrails upper rate */
  public readonly guardrailsUpperRate: bigint;

  /** The guardrails lower rate (can be negative) */
  public readonly guardrailsLowerRate: bigint;

  /** Whether the safe can reset the high water mark to current price per share */
  public readonly allowHighWaterMarkReset: boolean;

  /// v1.0.0 storage ///

  /** The smallest deposit accepted, in assets */
  public readonly minDeposit: bigint;

  /** The assets of the deposit requests waiting in standby */
  public readonly standbyAssets: bigint;

  /** The shares of the redeem requests waiting in standby */
  public readonly standbyShares: bigint;

  /** Whether new deposit requests go to standby, to be picked at settlement */
  public readonly depositCherryPick: boolean;

  /** Whether new redeem requests go to standby, to be picked at settlement */
  public readonly redeemCherryPick: boolean;

  /** The referenced proposal waiting to be settled, null when none is */
  public readonly pendingReferencedProposal: ReferencedProposal | null;

  /** Who can receive shares in a transfer */
  public readonly transferMode: TransferMode;

  /** The ERC4626 vault sync redeems pull liquidity from, the zero address when disabled */
  public readonly liquidityBuffer: Address;

  /** The account sync redeems are paid from: the safe unless another one is set */
  public readonly liquidityAccount: Address;

  /// Bytecoded ///
  public readonly version: VersionOrLatest;


  constructor({
    asset,
    underlyingDecimals,
    totalAssets,
    newTotalAssets,
    depositEpochId,
    depositSettleId,
    lastDepositEpochIdSettled,
    redeemEpochId,
    redeemSettleId,
    lastRedeemEpochIdSettled,
    pendingSilo,
    wrappedNativeToken,
    decimalsOffset,
    totalAssetsExpiration,
    totalAssetsLifespan,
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
    version,
    protocolRate,
    securityCouncil,
    superOperator,
    safeLocked,
    superOperatorLocked,
    maxCap,
    syncMode,
    isSyncRedeemAllowed,
    isAsyncOnly,
    accessMode,
    guardrailsActivated,
    guardrailsUpperRate,
    guardrailsLowerRate,
    externalSanctionsList,
    allowHighWaterMarkReset,
    minDeposit,
    standbyAssets,
    standbyShares,
    depositCherryPick,
    redeemCherryPick,
    pendingReferencedProposal,
    transferMode,
    liquidityBuffer,
    liquidityAccount,
    ...config
  }: IVault) {
    super({ ...config, decimals: 18 });
    this.asset = asset;
    this.underlyingDecimals = underlyingDecimals;
    this.totalAssets = totalAssets;
    this.newTotalAssets = newTotalAssets;
    this.depositEpochId = depositEpochId;
    this.depositSettleId = depositSettleId;
    this.lastDepositEpochIdSettled = lastDepositEpochIdSettled;
    this.redeemEpochId = redeemEpochId;
    this.redeemSettleId = redeemSettleId;
    this.lastRedeemEpochIdSettled = lastRedeemEpochIdSettled;
    this.pendingSilo = pendingSilo;
    this.wrappedNativeToken = wrappedNativeToken;
    this.decimalsOffset = decimalsOffset;
    this.totalAssetsExpiration = totalAssetsExpiration;
    this.totalAssetsLifespan = totalAssetsLifespan;
    this.feeRegistry = feeRegistry;
    this.newRatesTimestamp = newRatesTimestamp;
    this.lastFeeTime = lastFeeTime;
    this.highWaterMark = highWaterMark;
    this.cooldown = cooldown ?? 0n;
    this.feeRates = feeRates;
    this.upcomingFeeRates = upcomingFeeRates ?? null;
    this.protocolRate = protocolRate;
    this.owner = owner;
    this.pendingOwner = pendingOwner;
    this.whitelistManager = whitelistManager;
    this.feeReceiver = feeReceiver;
    this.safe = safe;
    this.valuationManager = valuationManager;
    this.state = state;
    this.accessMode = accessMode ?? (isWhitelistActivated ? AccessMode.Whitelist : AccessMode.Blacklist);
    this.isWhitelistActivated = this.accessMode === AccessMode.Whitelist;
    this.version = version;
    this.securityCouncil = securityCouncil ?? ("0x0000000000000000000000000000000000000000" as Address);
    this.superOperator = superOperator ?? ("0x0000000000000000000000000000000000000000" as Address);
    this.safeLocked = safeLocked ?? false;
    this.superOperatorLocked = superOperatorLocked ?? false;
    this.maxCap = maxCap ?? 0n;
    this.syncMode = syncMode ?? SyncMode.Both;
    // Older vaults read as Both in storage but have no sync redeem
    const hasSyncRedeem = ["latest", Version.v1_0_0, Version.v0_6_0].includes(version);
    this.isSyncRedeemAllowed =
      isSyncRedeemAllowed ??
      (hasSyncRedeem && syncMode !== undefined && (syncMode === SyncMode.Both || syncMode === SyncMode.SyncRedeem));
    this.isAsyncOnly = isAsyncOnly ?? false;
    this.guardrailsActivated = guardrailsActivated ?? false;
    this.guardrailsUpperRate = guardrailsUpperRate ?? 0n;
    this.guardrailsLowerRate = guardrailsLowerRate ?? 0n;
    this.externalSanctionsList = externalSanctionsList ?? ("0x0000000000000000000000000000000000000000" as Address);
    this.allowHighWaterMarkReset = allowHighWaterMarkReset ?? false;
    this.minDeposit = minDeposit ?? 0n;
    this.standbyAssets = standbyAssets ?? 0n;
    this.standbyShares = standbyShares ?? 0n;
    this.depositCherryPick = depositCherryPick ?? false;
    this.redeemCherryPick = redeemCherryPick ?? false;
    this.pendingReferencedProposal = pendingReferencedProposal ?? null;
    this.transferMode = transferMode ?? TransferMode.Unrestricted;
    this.liquidityBuffer = liquidityBuffer ?? ZERO_ADDRESS;
    // The zero address in storage means the default: the safe
    this.liquidityAccount = liquidityAccount && liquidityAccount !== ZERO_ADDRESS ? liquidityAccount : safe;
  }

  public convertToAssets(
    shares: BigIntish,
    rounding?: RoundingDirection
  ): bigint {
    return VaultUtils.convertToAssets(shares, this, rounding);
  }

  public convertToShares(
    assets: BigIntish,
    rounding?: RoundingDirection
  ): bigint {
    return VaultUtils.convertToShares(assets, this, rounding);
  }

  public calculateTotalAssetsAtHWM(): bigint {
    return VaultUtils.calculateShareValue(this.highWaterMark, this);
  }

  public calculateAssetsToUnwind(
    sharesToRedeem: BigIntish,
    assetsPendingDeposit: BigIntish,
    safeAssetBalance: BigIntish
  ): bigint {
    return VaultUtils.calculateAssetsToUnwind(
      sharesToRedeem,
      assetsPendingDeposit,
      safeAssetBalance,
      this
    );
  }

  public getAbi() {
    switch (this.version) {
      case Version.v1_0_0:
        return vaultAbi_v1_0_0;
      case Version.v0_6_0:
        return vaultAbi_v0_6_0;
      case Version.v0_5_1:
        return vaultAbi_v0_5_1;
      case Version.v0_5_0:
        return vaultAbi_v0_5_0;
      case Version.v0_4_0:
        return vaultAbi_v0_4_0;
      case Version.v0_3_0:
        return vaultAbi_v0_3_0;
      case Version.v0_2_0:
        return vaultAbi_v0_2_0;
      case Version.v0_1_0:
        return vaultAbi_v0_2_0;
    }
    throw new Error("Unknown version");
  }
}
