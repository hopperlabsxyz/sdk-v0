import { MathLib, resolveVersion, VaultUtils } from "@lagoon-protocol/v0-core";
import type {  VersionOrLatest } from "@lagoon-protocol/v0-core";
import  { Version } from "@lagoon-protocol/v0-core";

import { SECONDS_PER_YEAR } from "../constants";

/** Thrown when fees exceed the proposed total assets, where settlement reverts. */
export class FeesExceedTotalAssetsError extends Error {
  constructor(
    readonly fees: bigint,
    readonly totalAssets: bigint
  ) {
    super(`Fees (${fees}) exceed the proposed total assets (${totalAssets}): the settlement would revert.`);
    this.name = "FeesExceedTotalAssetsError";
  }
}

/**
 * Computes the fees for a vault
 * @param vault - The vault to compute the fees for
 * @param newTotalAssets - The new total assets of the vault
 * @returns The total fees, management fees, performance fees, and excess returns
 */
export function computeFees(
  vault: {
    decimals: number;
    underlyingDecimals: number;
    newTotalAssets: bigint;
    totalAssets: bigint;
    totalSupply: bigint;
    highWaterMark: bigint;
    lastFeeTime: bigint;
    feeRates: { managementRate: number; performanceRate: number };
    protocolRate: bigint;
    version: VersionOrLatest;
  },
  totalAssetsForSimulation: bigint,
  simulationTimestamp?: bigint
): {
  totalFees: {
    inShares: bigint;
    inAssets: bigint;
  };
  managementFees: {
    manager: { inShares: bigint; inAssets: bigint };
    protocol: { inShares: bigint; inAssets: bigint };
  };
  performanceFees: {
    manager: { inShares: bigint; inAssets: bigint };
    protocol: { inShares: bigint; inAssets: bigint };
  };
  excessReturns: bigint;
} {
  const decimalsOffset = vault.decimals - vault.underlyingDecimals;
  const oneShare = 10n ** BigInt(vault.decimals);

  const managementFeesInAssets = simulateManagementFees({ proposedTotalAssets: totalAssetsForSimulation }, {
    totalAssets: vault.totalAssets,
    lastFeeTime: vault.lastFeeTime,
    managementRate: vault.feeRates.managementRate,
    version: resolveVersion(vault.version),
    simulationTimestamp,
  });

  const pricePerShareAfterManagementFees = VaultUtils.convertToAssets(
    oneShare,
    {
      decimalsOffset,
      totalAssets: totalAssetsForSimulation - managementFeesInAssets,
      totalSupply: vault.totalSupply,
    },
    "Up"
  );

  const performanceFeesInAssets = simulatePerformanceFee(
    {
      rate: vault.feeRates.performanceRate,
      pricePerShare: pricePerShareAfterManagementFees
    },
    {
      highWaterMark: vault.highWaterMark,
      totalSupply: vault.totalSupply,
      vaultDecimals: vault.decimals,
    });

  const totalFeesInAssets =
    performanceFeesInAssets.value + managementFeesInAssets;

  // The contract's `_totalAssets - totalFees` is checked arithmetic: it reverts (Panic 0x11) here.
  if (totalFeesInAssets > totalAssetsForSimulation) {
    throw new FeesExceedTotalAssetsError(totalFeesInAssets, totalAssetsForSimulation);
  }

  const totalFeesInShares = VaultUtils.convertToShares(totalFeesInAssets, {
    decimalsOffset,
    totalAssets: totalAssetsForSimulation - totalFeesInAssets, // after fees
    totalSupply: vault.totalSupply,
  });

  const totalSupplyAfterFees = vault.totalSupply + totalFeesInShares;

  const managementFeesInShares = VaultUtils.convertToShares(
    managementFeesInAssets,
    {
      totalAssets: totalAssetsForSimulation,
      totalSupply: totalSupplyAfterFees,
      decimalsOffset,
    }
  );

  const performanceFeesInShares = VaultUtils.convertToShares(
    performanceFeesInAssets.value,
    {
      totalAssets: totalAssetsForSimulation,
      totalSupply: totalSupplyAfterFees,
      decimalsOffset,
    }
  );

  const splitFee = (
    feeShares: bigint
  ): {
    manager: { inShares: bigint; inAssets: bigint };
    protocol: { inShares: bigint; inAssets: bigint };
  } => {
    const protocolShares = MathLib.mulDivUp(feeShares, vault.protocolRate, VaultUtils.BPS);
    const managerShares = feeShares - protocolShares;
    const conversion = {
      totalAssets: totalAssetsForSimulation,
      totalSupply: totalSupplyAfterFees,
      decimalsOffset,
    };
    return {
      manager: {
        inShares: managerShares,
        inAssets: VaultUtils.convertToAssets(managerShares, conversion),
      },
      protocol: {
        inShares: protocolShares,
        inAssets: VaultUtils.convertToAssets(protocolShares, conversion),
      },
    };
  };

  return {
    totalFees: {
      inShares: totalFeesInShares,
      inAssets: totalFeesInAssets,
    },
    managementFees: splitFee(managementFeesInShares),
    performanceFees: splitFee(performanceFeesInShares),
    excessReturns: performanceFeesInAssets.excessReturns,
  };
}

/**
 *
 * @param newTotalAssets - The new total assets of the vault
 * @param previousTotalAssets - The previous total assets of the vault. Not used now but will likely be used in the future.
 * @param lastFeeTime - The last fee time of the vault (unix timestamp in seconds)
 * @param managementRate - The management rate of the vault
 * @param version - The version of the vault
 * @returns The management fees in assets
 */
export function simulateManagementFees(
  { proposedTotalAssets }: { proposedTotalAssets: bigint },
  {
    totalAssets,
    lastFeeTime,
    managementRate,
    version,
    simulationTimestamp,
  }: {
    totalAssets: bigint;
    lastFeeTime: bigint;
    managementRate: number;
    version: Version;
    simulationTimestamp?: bigint;
  }): bigint {
  if (managementRate === 0) return 0n;
  const isV1 = version === Version.v1_0_0;
  const isV060 = version === Version.v0_6_0;
  // from v0.6.0 the fee is taken on the average of the current and the proposed total assets
  const feeBase = isV1 || isV060 ? (totalAssets + proposedTotalAssets) / 2n : proposedTotalAssets;
  const nowUnix = simulationTimestamp ?? BigInt(Math.trunc(Date.now() / 1000));
  const timeElapsed = nowUnix - BigInt(lastFeeTime);
  const annualRate = BigInt(managementRate);
  const annualFee = MathLib.mulDivUp(feeBase, annualRate, VaultUtils.BPS);
  const fee = MathLib.mulDivUp(annualFee, timeElapsed, BigInt(SECONDS_PER_YEAR));
  // v1.0.0 caps the fee at what the vault holds, so a near-total loss no longer reverts
  return isV1 ? MathLib.min(fee, proposedTotalAssets) : fee;
}

/**
 *
 * @param performanceRate - The performance rate of the vault
 * @param totalSupply - The total supply of the vault
 * @param pricePerShare - The price per share of the vault
 * @param highWaterMark - The high water mark of the vault
 * @param vaultDecimals - The decimals of the vault
 * @returns The performance fees in assets and the excess returns
 */
export function simulatePerformanceFee(
  {
    rate,
    pricePerShare
  }: { rate: number, pricePerShare: bigint },
  {
    totalSupply,
    highWaterMark,
    vaultDecimals,
  }: {
    totalSupply: bigint;
    highWaterMark: bigint;
    vaultDecimals: number;
  }): { excessReturns: bigint; value: bigint } {
  let profitPerShare = 0n;

  if (pricePerShare > highWaterMark) {
    profitPerShare = pricePerShare - highWaterMark;
  }
  const excessReturns = MathLib.mulDivUp(
    profitPerShare,
    totalSupply,
    10n ** BigInt(vaultDecimals)
  );
  return {
    excessReturns,
    value: MathLib.mulDivUp(excessReturns, BigInt(rate), VaultUtils.BPS),
  };
}
