import { expect, test } from "vitest";
import {
  FeesExceedTotalAssetsError,
  InsufficientSafeAssetsError,
  LossExceedsTotalAssetsError,
  PicksNotAllowedError,
  simulate,
} from "../src/simulation";
import { SECONDS_PER_YEAR } from "../src/constants";
import { computeTotalAssetsAtHighWaterMark } from "../src/totalAssetsAtHighWaterMark";
import { SimulationInput } from "../src/types";
import { MathLib, SettleMode, Version } from "@lagoon-protocol/v0-core";


test("simulation should not throw an error", () => {
    const simulationInput: SimulationInput = {
      totalAssetsForSimulation: 1000100n,
      assetsInSafe: 9826583326672083n,
      pendingSiloBalances: {
        assets: 0n,
        shares: 0n,
      },
      pendingSettlement: {
        assets: 0n,
        shares: 0n,
      },
      settleDeposit: true,
      inception: {
        timestamp: 1765267664,
        pricePerShare: 1000000n,
      },
      thirtyDay: {
        timestamp: 1765267664,
        pricePerShare: 1000000n,
      },
    };
    
    const vaultForSimulation = {
      decimals: 18,
      underlyingDecimals: 6,
      newTotalAssets: 1001000n,
      totalAssets: 1000000n,
      totalSupply: 1000000000000000000n,
      highWaterMark: 1000000n,
      lastFeeTime: 1765267664n,
      feeRates: { managementRate: 5, performanceRate: 20, entryRate: 0, exitRate: 0 },
      version: Version.v0_5_0,
      protocolRate: 0n,
    };

    simulate(vaultForSimulation, simulationInput);
});

test("simulation should compute entry fees when entryRate > 0", () => {
    const simulationInput: SimulationInput = {
      totalAssetsForSimulation: 1_000_000n,
      assetsInSafe: 500_000n,
      pendingSiloBalances: {
        assets: 100_000n,
        shares: 0n,
      },
      pendingSettlement: {
        assets: 100_000n,
        shares: 0n,
      },
      settleDeposit: true,
    };

    const vault = {
      decimals: 18,
      underlyingDecimals: 6,
      newTotalAssets: 10n ** 6n,
      totalAssets: 10n ** 6n,
      totalSupply: 10n ** 18n,
      highWaterMark: 10n ** 6n,
      lastFeeTime: BigInt(Math.floor(Date.now() / 1000)),
      feeRates: { managementRate: 0, performanceRate: 0, entryRate: 100, exitRate: 0 }, // 1% entry
      version: Version.v0_6_0,
      protocolRate: 0n,
    };

    const result = simulate(vault, simulationInput);

    // Entry fee should be non-zero (protocolRate=0 → all goes to manager)
    expect(result.entryFees.manager.inShares).toBeGreaterThan(0n);
    expect(result.entryFees.manager.inAssets).toBeGreaterThan(0n);
    expect(result.entryFees.protocol.inShares).toBe(0n);
    expect(result.entryFees.protocol.inAssets).toBe(0n);

    // Exit fees should be zero (no redemptions, exitRate = 0)
    expect(result.exitFees.manager.inShares).toBe(0n);
    expect(result.exitFees.manager.inAssets).toBe(0n);
    expect(result.exitFees.protocol.inShares).toBe(0n);
    expect(result.exitFees.protocol.inAssets).toBe(0n);
});

test("simulation should compute exit fees when exitRate > 0", () => {
    const simulationInput: SimulationInput = {
      totalAssetsForSimulation: 1_000_000n,
      assetsInSafe: 500_000n,
      pendingSiloBalances: {
        assets: 0n,
        shares: 10n ** 17n, // 0.1 shares pending redeem
      },
      pendingSettlement: {
        assets: 0n,
        shares: 10n ** 17n,
      },
      settleDeposit: false,
    };

    const vault = {
      decimals: 18,
      underlyingDecimals: 6,
      newTotalAssets: 10n ** 6n,
      totalAssets: 10n ** 6n,
      totalSupply: 10n ** 18n,
      highWaterMark: 10n ** 6n,
      lastFeeTime: BigInt(Math.floor(Date.now() / 1000)),
      feeRates: { managementRate: 0, performanceRate: 0, entryRate: 0, exitRate: 100 }, // 1% exit
      version: Version.v0_6_0,
      protocolRate: 0n,
    };

    const result = simulate(vault, simulationInput);

    // Exit fee should be non-zero (protocolRate=0 → all goes to manager)
    expect(result.exitFees.manager.inShares).toBeGreaterThan(0n);
    expect(result.exitFees.manager.inAssets).toBeGreaterThan(0n);
    expect(result.exitFees.protocol.inShares).toBe(0n);
    expect(result.exitFees.protocol.inAssets).toBe(0n);
    // Entry fees should be zero (no deposits)
    expect(result.entryFees.manager.inShares).toBe(0n);
    expect(result.entryFees.manager.inAssets).toBe(0n);
    expect(result.entryFees.protocol.inShares).toBe(0n);
    expect(result.entryFees.protocol.inAssets).toBe(0n);
});

// Pre-first-valuation: shares minted but totalAssets = 0 → currentPricePerShare rounds to 0n.
// simulate() must not throw "Division by zero" and APRs must be undefined for that period.
test("simulation should not throw when currentPricePerShare is 0n", () => {
    const simulationInput: SimulationInput = {
      totalAssetsForSimulation: 260_000_000_511_285n, // ~260M USDC (6 decimals)
      assetsInSafe: 0n,
      pendingSiloBalances: { assets: 0n, shares: 0n },
      pendingSettlement: { assets: 0n, shares: 0n },
      settleDeposit: true,
      inception: { timestamp: 1765267664, pricePerShare: 0n },
      thirtyDay: { timestamp: 1765267664, pricePerShare: 0n },
    };

    const vault = {
      decimals: 18,
      underlyingDecimals: 6,
      newTotalAssets: 2n ** 256n - 1n, // canSettle = false (MAX_UINT_256)
      totalAssets: 0n,
      totalSupply: 26_511_259_000_000_000_000n, // ~26.5 shares minted, no NAV yet
      highWaterMark: 0n,
      lastFeeTime: BigInt(Math.floor(Date.now() / 1000)) - 3600n,
      feeRates: { managementRate: 0, performanceRate: 0, entryRate: 0, exitRate: 0 },
      version: Version.v0_6_0,
      protocolRate: 0n,
    };

    const result = simulate(vault, simulationInput);

    expect(result.periodNetApr).toBeUndefined();
    expect(result.periodGrossApr).toBeUndefined();
    expect(result.thirtyDaysNetApr).toBeUndefined();
    expect(result.inceptionNetApr).toBeUndefined();
});

// close(0) reverts on-chain: fees accrued since lastFeeTime exceed the proposal.
const closingVault = {
  decimals: 18,
  underlyingDecimals: 6,
  newTotalAssets: 0n,
  totalAssets: 90_000_000n,
  totalSupply: 90_000_000_000_000_000_000n,
  highWaterMark: 1_000_000n,
  lastFeeTime: 1780305935n,
  feeRates: { managementRate: 200, performanceRate: 0, entryRate: 0, exitRate: 0 },
  version: Version.v0_6_0,
  protocolRate: 0n,
};
const settlementAt = (totalAssetsForSimulation: bigint): SimulationInput => ({
  totalAssetsForSimulation,
  assetsInSafe: 0n,
  pendingSiloBalances: { assets: 0n, shares: 0n },
  pendingSettlement: { assets: 0n, shares: 0n },
  settleDeposit: true,
  simulationTimestamp: 1790334000n,
});

test("simulation throws the settlement's revert when fees exceed the proposed total assets", () => {
  expect(() => simulate(closingVault, settlementAt(0n))).toThrow(FeesExceedTotalAssetsError);
  expect(() => simulate(closingVault, settlementAt(90_000_000n))).not.toThrow();
});

test("fees equal to the proposed total assets settle, one unit less reverts", () => {
  // One year at 2% on the average of 1000 and the proposal: 11 for a proposal of 10 or 11.
  const vault = { ...closingVault, totalAssets: 1000n, totalSupply: 10n ** 15n, lastFeeTime: 0n };
  const at = (proposed: bigint) => ({ ...settlementAt(proposed), simulationTimestamp: BigInt(SECONDS_PER_YEAR) });
  expect(() => simulate(vault, at(11n))).not.toThrow();
  expect(() => simulate(vault, at(10n))).toThrow(FeesExceedTotalAssetsError);
});

test("a proposed total assets of 0 is a proposal, not a missing value", () => {
  expect(computeTotalAssetsAtHighWaterMark({ ...closingVault }, 0n)).not.toBe(
    computeTotalAssetsAtHighWaterMark({ ...closingVault })
  );
});

test("v1.0.0 takes the management fee on the average, like v0.6.0", () => {
  const v1 = { ...closingVault, version: Version.v1_0_0 };
  expect(simulate(v1, settlementAt(120_000_000n)).managementFees).toEqual(
    simulate(closingVault, settlementAt(120_000_000n)).managementFees
  );
});

test("v1.0.0 caps the management fee at the proposed total assets instead of reverting", () => {
  const v1 = { ...closingVault, version: Version.v1_0_0, totalAssets: 1000n, totalSupply: 10n ** 15n, lastFeeTime: 0n };
  const at = (proposed: bigint) => ({ ...settlementAt(proposed), simulationTimestamp: BigInt(SECONDS_PER_YEAR) });
  expect(simulate(v1, at(10n)).managementFees.manager.inAssets).toBeLessThanOrEqual(10n);
  expect(() => simulate(v1, at(0n))).not.toThrow();
});

// A v1.0.0 vault at a price of 1, with no fees and no pending proposal.
const v1Vault = {
  decimals: 18,
  underlyingDecimals: 6,
  newTotalAssets: MathLib.MAX_UINT_256,
  totalAssets: 100_000_000n,
  totalSupply: 100n * 10n ** 18n,
  highWaterMark: 1_000_000n,
  lastFeeTime: 1780305935n,
  feeRates: { managementRate: 0, performanceRate: 0, entryRate: 0, exitRate: 0 },
  version: Version.v1_0_0,
  protocolRate: 0n,
};
const v1Input = (overrides: Partial<SimulationInput>): SimulationInput => ({
  totalAssetsForSimulation: 100_000_000n,
  assetsInSafe: 0n,
  pendingSiloBalances: { assets: 0n, shares: 0n },
  pendingSettlement: { assets: 0n, shares: 0n },
  simulationTimestamp: 1790334000n,
  ...overrides,
});
const alice = "0x0000000000000000000000000000000000000001";

test("a referenced valuation applies the change measured since the reference", () => {
  // 100 measured at 110, then 50 deposited: the vault holds 150 and 160 is applied.
  const vault = { ...v1Vault, totalAssets: 150_000_000n, feeRates: { ...v1Vault.feeRates, managementRate: 200 } };
  const referenced = simulate(vault, v1Input({ totalAssetsForSimulation: 110_000_000n, referenceTotalAssets: 100_000_000n }));
  const plain = simulate(vault, v1Input({ totalAssetsForSimulation: 160_000_000n }));
  expect(referenced.appliedTotalAssets).toBe(160_000_000n);
  expect(referenced).toEqual(plain);

  // A reference equal to the current total assets changes nothing.
  expect(simulate(vault, v1Input({ totalAssetsForSimulation: 110_000_000n, referenceTotalAssets: 150_000_000n }))).toEqual(
    simulate(vault, v1Input({ totalAssetsForSimulation: 110_000_000n }))
  );
});

test("a referenced loss larger than the total assets is refused", () => {
  const vault = { ...v1Vault, totalAssets: 10_000_000n };
  expect(() =>
    simulate(vault, v1Input({ totalAssetsForSimulation: 50_000_000n, referenceTotalAssets: 100_000_000n }))
  ).toThrow(LossExceedsTotalAssetsError);
});

test("each settle mode settles its own side only", () => {
  const pending = { assets: 20_000_000n, shares: 10n * 10n ** 18n };
  const at = (settleMode: SettleMode) =>
    simulate(v1Vault, v1Input({ pendingSiloBalances: pending, assetsInSafe: 10_000_000n, settleMode })).totalAssets;
  expect(at(SettleMode.None)).toBe(100_000_000n);
  expect(at(SettleMode.Deposit)).toBe(120_000_000n);
  expect(at(SettleMode.Redeem)).toBe(90_000_000n);
  expect(at(SettleMode.Both)).toBe(110_000_000n);
});

test("settleDeposit still works: true settles both sides, false redemptions only", () => {
  const pending = { assets: 20_000_000n, shares: 10n * 10n ** 18n };
  const at = (overrides: Partial<SimulationInput>) =>
    simulate(v1Vault, v1Input({ pendingSiloBalances: pending, assetsInSafe: 10_000_000n, ...overrides }));
  expect(at({ settleDeposit: true })).toEqual(at({ settleMode: SettleMode.Both }));
  expect(at({ settleDeposit: false })).toEqual(at({ settleMode: SettleMode.Redeem }));
});

test("v1.0.0 refuses a settlement the Safe cannot fund, older versions skip the redemptions", () => {
  const input = (settleMode: SettleMode) =>
    v1Input({ pendingSiloBalances: { assets: 4_000_000n, shares: 10n * 10n ** 18n }, settleMode });
  expect(() => simulate(v1Vault, input(SettleMode.Redeem))).toThrow(InsufficientSafeAssetsError);
  // The deposits fund 4 of the 10 needed: Both is refused too, and the error says what is missing.
  try {
    simulate(v1Vault, input(SettleMode.Both));
    expect.unreachable();
  } catch (error) {
    expect((error as InsufficientSafeAssetsError).assetsToUnwind).toBe(6_000_000n);
  }
  expect(simulate(v1Vault, input(SettleMode.Deposit)).totalAssets).toBe(104_000_000n);
  const v06 = simulate({ ...v1Vault, version: Version.v0_6_0 }, input(SettleMode.Both));
  expect(v06.totalAssets).toBe(104_000_000n);
  expect(v06.assetsToUnwind).toBe(6_000_000n);
});

test("picks join the batch, standby amounts that are not picked stay out", () => {
  // The silo holds 30 assets of which 25 are standby, and 15 shares of which 10 are standby.
  const base = {
    pendingSiloBalances: { assets: 30_000_000n, shares: 15n * 10n ** 18n },
    standby: { assets: 25_000_000n, shares: 10n * 10n ** 18n },
    assetsInSafe: 50_000_000n,
    settleMode: SettleMode.Both,
  };
  // No picks: 5 deposited, 5 redeemed.
  expect(simulate(v1Vault, v1Input(base)).totalAssets).toBe(100_000_000n);
  // A full deposit pick of 20 and a partial redeem pick of 4: 25 deposited, 9 redeemed.
  const picked = simulate(
    v1Vault,
    v1Input({
      ...base,
      depositPicks: [{ controller: alice, assets: 20_000_000n }],
      redeemPicks: [{ controller: alice, shares: 4n * 10n ** 18n }],
    })
  );
  expect(picked.totalAssets).toBe(116_000_000n);
  // Picked shares count in what the Safe must fund.
  expect(() =>
    simulate(v1Vault, v1Input({ ...base, assetsInSafe: 0n, settleMode: SettleMode.Redeem, redeemPicks: [{ controller: alice, shares: 4n * 10n ** 18n }] }))
  ).toThrow(InsufficientSafeAssetsError);
});

test("with a pending proposal, picks add to the frozen batch", () => {
  const result = simulate(
    { ...v1Vault, isTotalAssetsProposedWithReference: true },
    v1Input({
      pendingSiloBalances: { assets: 40_000_000n, shares: 0n },
      pendingSettlement: { assets: 5_000_000n, shares: 0n },
      standby: { assets: 25_000_000n, shares: 0n },
      depositPicks: [{ controller: alice, assets: 20_000_000n }],
      settleMode: SettleMode.Deposit,
    })
  );
  expect(result.totalAssets).toBe(125_000_000n);
});

test("picks for a side the mode does not settle are refused", () => {
  const depositPicks = [{ controller: alice, assets: 1n }] as const;
  expect(() => simulate(v1Vault, v1Input({ settleMode: SettleMode.Redeem, depositPicks: [...depositPicks] }))).toThrow(PicksNotAllowedError);
  expect(() => simulate(v1Vault, v1Input({ settleMode: SettleMode.None, redeemPicks: [{ controller: alice, shares: 1n }] }))).toThrow(PicksNotAllowedError);
});
