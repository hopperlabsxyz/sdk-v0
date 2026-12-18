import { MathLib, resolveVersion, SettleMode, Version } from "@lagoon-protocol/v0-core";
import type { VersionOrLatest } from "@lagoon-protocol/v0-core";
import { VaultUtils } from "@lagoon-protocol/v0-core";
import { computeTotalAssetsAtHighWaterMark } from "../totalAssetsAtHighWaterMark";
import type { SimulationInput, SimulationResult } from "../types";
import { computeFees } from "./fees";
import { computeAPR } from "../APR";

/** Thrown when a referenced valuation records a loss larger than the vault's total assets. */
export class LossExceedsTotalAssetsError extends Error {
  constructor() {
    super("The loss exceeds the total assets: the proposal would revert.");
    this.name = "LossExceedsTotalAssetsError";
  }
}

/** Thrown when a v1.0.0 settlement would revert because the Safe cannot fund the redemptions. */
export class InsufficientSafeAssetsError extends Error {
  constructor(readonly assetsToUnwind: bigint) {
    super(`The Safe is missing ${assetsToUnwind} assets to fund the redemptions: the settlement would revert.`);
    this.name = "InsufficientSafeAssetsError";
  }
}

/** Thrown when picks are given for a side the settle mode does not settle. */
export class PicksNotAllowedError extends Error {
  constructor() {
    super("Picks were given for a side the settle mode does not settle: the settlement would revert.");
    this.name = "PicksNotAllowedError";
  }
}

/** The valuation a referenced proposal applies: the current total assets plus the change measured since the reference. */
export function computeAppliedTotalAssets(totalAssets: bigint, referenceTotalAssets: bigint, newTotalAssets: bigint): bigint {
  const applied = totalAssets + newTotalAssets - referenceTotalAssets;
  if (applied < 0n) throw new LossExceedsTotalAssetsError();
  return applied;
}

/**
 * Simulates a deposit or withdrawal of assets into a vault
 * @param vault - The vault to simulate the deposit or withdrawal for
 * @param amount - The amount of assets to deposit or withdraw
 * @param lastTotalAssetsUpdateTimestamp - The timestamp of the last total assets update
 * @returns The new vault state after the deposit or withdrawal
 */
export function simulate(
  vault: {
    decimals: number;
    underlyingDecimals: number;
    newTotalAssets: bigint;
    totalSupply: bigint;
    totalAssets: bigint;
    highWaterMark: bigint;
    lastFeeTime: bigint;
    feeRates: { managementRate: number; performanceRate: number; entryRate: number; exitRate: number };
    protocolRate: bigint;
    version: VersionOrLatest;
    isTotalAssetsProposedWithReference?: boolean;
  },
  input: SimulationInput
): SimulationResult {
  const appliedTotalAssets =
    input.referenceTotalAssets === undefined
      ? input.totalAssetsForSimulation
      : computeAppliedTotalAssets(vault.totalAssets, input.referenceTotalAssets, input.totalAssetsForSimulation);
  const mode = input.settleMode ?? (input.settleDeposit ? SettleMode.Both : SettleMode.Redeem);
  const settlesDeposits = mode === SettleMode.Deposit || mode === SettleMode.Both;
  const settlesRedeems = mode === SettleMode.Redeem || mode === SettleMode.Both;
  const depositPicks = input.depositPicks ?? [];
  const redeemPicks = input.redeemPicks ?? [];
  if ((!settlesDeposits && depositPicks.length != 0) || (!settlesRedeems && redeemPicks.length != 0)) {
    throw new PicksNotAllowedError();
  }

  const decimalsOffset = vault.decimals - vault.underlyingDecimals;
  const oneShare = 10n ** BigInt(vault.decimals);
  const now = input.simulationTimestamp ?? BigInt(Math.trunc(new Date().getTime() / 1000));

  // We first compute the gross price per share. This is the price per share before the fees.
  const grossPricePerShare = VaultUtils.convertToAssets(oneShare, {
    totalAssets: appliedTotalAssets,
    totalSupply: vault.totalSupply,
    decimalsOffset,
  });

  const currentPricePerShare = VaultUtils.convertToAssets(oneShare, {
    totalAssets: vault.totalAssets,
    totalSupply: vault.totalSupply,
    decimalsOffset,
  });

  // We then compute the fees
  const { totalFees, performanceFees, managementFees, excessReturns } =
    computeFees(vault, appliedTotalAssets, input.simulationTimestamp);

  // A proposal is pending, so the batch to settle is frozen. Otherwise the next proposal freezes
  // everything in the silo but the standby pools.
  const canSettle = vault.newTotalAssets != MathLib.MAX_UINT_256 || vault.isTotalAssetsProposedWithReference === true;
  const assetsToDeposit = settlesDeposits
    ? (canSettle ? input.pendingSettlement.assets : input.pendingSiloBalances.assets - (input.standby?.assets ?? 0n)) +
      depositPicks.reduce((sum, pick) => sum + pick.assets, 0n)
    : 0n;
  const sharesToRedeem = settlesRedeems
    ? (canSettle ? input.pendingSettlement.shares : input.pendingSiloBalances.shares - (input.standby?.shares ?? 0n)) +
      redeemPicks.reduce((sum, pick) => sum + pick.shares, 0n)
    : 0n;
  const totalSupplyAfterFees = vault.totalSupply + totalFees.inShares;

  // Now that we know the fees we can compute the new price per share.
  const netPricePerShare = VaultUtils.convertToAssets(oneShare, {
    totalAssets: appliedTotalAssets,
    totalSupply: totalSupplyAfterFees,
    decimalsOffset,
  });

  // We have all the information to compute the new high water mark.
  const highWaterMark = MathLib.max(vault.highWaterMark, netPricePerShare);

  // We have everything to evaluate the past performance and can now compute the APRs.
  // computeAPR returns undefined when the baseline price is 0n (e.g. pre-first-valuation:
  // shares minted but totalAssets = 0) — callers should treat that as "APR not applicable".
  const periodNetApr = computeAPR({
    newPrice: netPricePerShare,
    oldPrice: currentPricePerShare,
    newTimestamp: now,
    oldTimestamp: vault.lastFeeTime,
  });

  const periodGrossApr = computeAPR({
    newPrice: grossPricePerShare,
    oldPrice: currentPricePerShare,
    newTimestamp: now,
    oldTimestamp: vault.lastFeeTime,
  });

  let thirtyDaysNetApr: number | undefined = undefined;
  if (input.thirtyDay) {
    thirtyDaysNetApr = computeAPR({
      newPrice: netPricePerShare,
      oldPrice: input.thirtyDay.pricePerShare,
      newTimestamp: now,
      oldTimestamp: BigInt(input.thirtyDay.timestamp),
    });
  }

  let inceptionNetApr: number | undefined = undefined;
  if (input.inception) {
    inceptionNetApr = computeAPR({
      newPrice: netPricePerShare,
      oldPrice: input.inception.pricePerShare,
      newTimestamp: now,
      oldTimestamp: BigInt(input.inception.timestamp),
    });
  }

  // After updating the valuation and taking fees. We can compute the assets
  // deposited if there is a settlement.
  const assetsDepositedIfSettle = computeAssetsDepositedIfSettle({
    assetsDepositedIfSettle: assetsToDeposit,
    totalAssets: appliedTotalAssets,
    totalSupply: totalSupplyAfterFees,
    decimalsOffset,
    entryRate: vault.feeRates.entryRate,
    protocolRate: vault.protocolRate,
  });

  // Same for the shares redeemed if there is a settlement and
  // without taking into assets available.
  const sharesRedeemedIfSettle = computeSharesRedeemsIfSettle({
    sharesRedeemedIfSettle: sharesToRedeem,
    totalAssets: appliedTotalAssets,
    totalSupply: totalSupplyAfterFees,
    decimalsOffset,
    exitRate: vault.feeRates.exitRate,
    protocolRate: vault.protocolRate,
  });

  // We can compute the assets to unwind.
  const assetsToUnwind = computeAssetsToUnwind({
    assetDepositedIfSettle: assetsDepositedIfSettle.inAssets,
    assetsInSafe: input.assetsInSafe,
    assetsWithdrawnIfSettle: sharesRedeemedIfSettle.inAssets,
  });

  // v1.0.0 reverts the whole settlement when the Safe cannot fund the redemptions; older versions skip them.
  if (assetsToUnwind > 0n && resolveVersion(vault.version) === Version.v1_0_0) {
    throw new InsufficientSafeAssetsError(assetsToUnwind);
  }

  let assetsTransferedFromSafe = MathLib.max(
    0n,
    sharesRedeemedIfSettle.inAssets - assetsDepositedIfSettle.inAssets
  );

  // We can compute the total assets and total supply after the deposits and redemptions.
  const { totalAssets, totalSupply } = computeTotalsAfterDepositsAndRedemptions(
    {
      totalAssets: appliedTotalAssets,
      totalSupply: totalSupplyAfterFees,
      assetsToUnwind,
      sharesRedeemedIfSettle,
      assetsDepositedIfSettle,
      assetsInSafe: input.assetsInSafe,
    }
  );

  // we can now compute the new total assets at high water mark.
  const totalAssetsAtHighWaterMark = computeTotalAssetsAtHighWaterMark(
    { ...vault, lastFeeTime: now, highWaterMark }, // we make sure to update last fee time to now
    totalAssets
  );

  return {
    managementFees,
    performanceFees,
    entryFees: assetsDepositedIfSettle.entryFees,
    exitFees: sharesRedeemedIfSettle.exitFees,
    pricePerShare: netPricePerShare,
    grossPricePerShare,
    highWaterMark,
    totalAssets,
    appliedTotalAssets,
    totalSupply,
    assetsTransferedFromSafe,
    excessReturns,
    periodNetApr,
    periodGrossApr,
    thirtyDaysNetApr,
    inceptionNetApr,
    totalAssetsAtHighWaterMark,
    assetsToUnwind,
  };
}

/**
 *
 * @param totalAssets - The total assets of the vault before the deposits and redemptions
 * @param totalSupply - The total supply of the vault before the deposits and redemptions after the fees
 * @param canHonorRedemptions - Whether the redemptions can be honored
 * @param sharesRedeemedIfSettle - The shares redeemed if settle
 * @param assetsDepositedIfSettle - The assets deposited if settle
 * @param assetsInSafe - The assets in safe
 * @returns The total assets and total supply of the vault after the deposits and redemptions
 */
function computeTotalsAfterDepositsAndRedemptions({
  totalAssets,
  totalSupply,
  assetsToUnwind,
  sharesRedeemedIfSettle,
  assetsDepositedIfSettle,
}: {
  totalAssets: bigint;
  totalSupply: bigint;
  assetsToUnwind: bigint;
  sharesRedeemedIfSettle: {
    inShares: bigint;
    inAssets: bigint;
  };
  assetsDepositedIfSettle: {
    inShares: bigint;
    inAssets: bigint;
  };
  assetsInSafe: bigint;
}) {
  totalAssets += assetsDepositedIfSettle.inAssets;
  totalSupply += assetsDepositedIfSettle.inShares;
  // This time we take into assets available. If there are assets to unwind it
  // means that we can not honor the redemptions.
  if (assetsToUnwind == 0n) {
    totalSupply -= sharesRedeemedIfSettle.inShares;
    totalAssets -= sharesRedeemedIfSettle.inAssets;
  }
  return {
    totalAssets,
    totalSupply,
  };
}

/**
 * Computes the assets the curator has to gather in the safe to honor the redemptions
 * @param assetDepositedIfSettle - The assets deposited if settle
 * @param assetsInSafe - The assets in safe
 * @param assetsWithdrawnIfSettle - The assets withdrawn if settle
 * @returns The assets to unwind
 */
function computeAssetsToUnwind({
  assetDepositedIfSettle,
  assetsInSafe,
  assetsWithdrawnIfSettle,
}: {
  assetDepositedIfSettle: bigint;
  assetsInSafe: bigint;
  assetsWithdrawnIfSettle: bigint;
}) {
  const assetsAvailable = assetDepositedIfSettle + assetsInSafe;

  return MathLib.max(0n, assetsWithdrawnIfSettle - assetsAvailable);
}

/**
 * Computes the assets deposited if settle.
 * @param assetsDepositedIfSettle - The assets the settlement deposits, 0 when it settles no deposits
 * @param totalAssets - The total assets of the vault before the deposits and redemptions.
 * @param totalSupply - The total supply of the vault before the deposits and redemptions after the fees.
 * @param decimalsOffset - The decimals offset of the vault
 * @returns The assets deposited if settle
 */
function computeAssetsDepositedIfSettle({
  assetsDepositedIfSettle,
  totalAssets,
  totalSupply,
  decimalsOffset,
  entryRate,
  protocolRate,
}: {
  assetsDepositedIfSettle: bigint;
  totalAssets: bigint;
  totalSupply: bigint;
  decimalsOffset: number;
  entryRate: number;
  protocolRate: bigint;
}): {
  inShares: bigint;
  inAssets: bigint;
  entryFees: {
    manager: { inShares: bigint; inAssets: bigint };
    protocol: { inShares: bigint; inAssets: bigint };
  };
} {
  const totalShares = VaultUtils.convertToShares(assetsDepositedIfSettle, {
    totalAssets: totalAssets,
    totalSupply: totalSupply,
    decimalsOffset,
  }, "Down");

  const entryFeeShares = MathLib.mulDivUp(totalShares, BigInt(entryRate), VaultUtils.BPS);

  const entryProtocolShares = MathLib.mulDivUp(entryFeeShares, protocolRate, VaultUtils.BPS);
  const entryManagerShares = entryFeeShares - entryProtocolShares;

  const conversion = { totalAssets, totalSupply, decimalsOffset };

  return {
    inAssets: assetsDepositedIfSettle,
    inShares: totalShares,
    entryFees: {
      manager: {
        inShares: entryManagerShares,
        inAssets: VaultUtils.convertToAssets(entryManagerShares, conversion),
      },
      protocol: {
        inShares: entryProtocolShares,
        inAssets: VaultUtils.convertToAssets(entryProtocolShares, conversion),
      },
    },
  };
}

/**
 * Computes the shares redeemed if settle.
 * We do not take into assets available because we are optimistic.
 * @param sharesRedeemedIfSettle - The shares the settlement redeems, 0 when it settles no redemptions
 * @param totalAssets - The total assets of the vault before the deposits and redemptions.
 * @param totalSupply - The total supply of the vault before the deposits and redemptions after the fees.
 * @param decimalsOffset - The decimals offset of the vault
 * @returns The shares redeemed if settle, optimistically
 */
function computeSharesRedeemsIfSettle({
  sharesRedeemedIfSettle,
  totalAssets,
  totalSupply,
  decimalsOffset,
  exitRate,
  protocolRate,
}: {
  sharesRedeemedIfSettle: bigint;
  totalAssets: bigint;
  totalSupply: bigint;
  decimalsOffset: number;
  exitRate: number;
  protocolRate: bigint;
}): {
  inShares: bigint;
  inAssets: bigint;
  exitFees: {
    manager: { inShares: bigint; inAssets: bigint };
    protocol: { inShares: bigint; inAssets: bigint };
  };
} {
  // Deduct exit fee from shares before converting to assets, matching the contract's
  // settleRedeem logic in ERC7540Lib.sol
  const exitFeeShares = MathLib.mulDivUp(sharesRedeemedIfSettle, BigInt(exitRate), VaultUtils.BPS);
  const netShares = sharesRedeemedIfSettle - exitFeeShares;

  const exitProtocolShares = MathLib.mulDivUp(exitFeeShares, protocolRate, VaultUtils.BPS);
  const exitManagerShares = exitFeeShares - exitProtocolShares;

  const conversion = { totalAssets, totalSupply, decimalsOffset };

  return {
    inShares: netShares,
    inAssets: VaultUtils.convertToAssets(netShares, conversion),
    exitFees: {
      manager: {
        inShares: exitManagerShares,
        inAssets: VaultUtils.convertToAssets(exitManagerShares, conversion),
      },
      protocol: {
        inShares: exitProtocolShares,
        inAssets: VaultUtils.convertToAssets(exitProtocolShares, conversion),
      },
    },
  };
}
