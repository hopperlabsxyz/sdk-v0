import { describe, expect } from "vitest";
import { zeroAddress, type Address } from "viem";
import { SyncMode, TransferMode, Version } from "@lagoon-protocol/v0-core";
import { testArbitrumV100 as test } from "./setup";
import {
  fetchEpochAndSettleIds,
  fetchPendingSettlement,
  fetchPendingSilo,
  fetchReferencedProposal,
  fetchStandbyPools,
  fetchUser,
  fetchV100State,
  fetchVault,
  STANDBY_DEPOSIT_ID,
  STANDBY_REDEEM_ID,
} from "../src/fetch";

// A v1.0.0 vault on WETH walked through a scripted session; the constants are the block of each step.
const vault: Address = "0x95DcFB1569331CAf2691475A5cFc2D4584d5ba1c";
const weth: Address = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
const sender: Address = "0xb03EdA433d5bB1ef76b63087D4042A92C02822bD"; // regular requests
const alice: Address = "0xb03eda433d5bb1ef76b63087d4042a92c02822bc"; // standby requests before the proposals
const bob: Address = "0xb03eda433d5bb1ef76b63087d4042a92c02822bf"; // standby request after the first proposal

const DEPOSIT_CHERRY_PICK_ON = 534_442_473n;
const STANDBY_DEPOSIT = 534_442_476n; // regular deposit of 4, standby deposit of 3, nothing proposed
const PROPOSE_WITH_REFERENCE = 534_442_482n;
const STANDBY_DEPOSIT_AFTER_PROPOSAL = 534_442_486n; // standby deposit of 2
const PROPOSE_PLAIN = 534_442_489n; // replaces the referenced proposal
const SETTLE_DEPOSIT_WITH_PICK = 534_442_497n; // picks the standby deposit of 3
const STANDBY_REDEEM = 534_442_528n; // regular and standby redeem of 1.75 each, nothing proposed
const PROPOSE_FOR_REDEEM = 534_442_537n;
const SETTLE_REDEEM_WITH_PARTIAL_PICK = 534_442_542n; // picks half of the standby redeem

const LIQUIDITY_ACCOUNT_SET = 534_442_552n; // set to bob, reset to the default right after

const UNIT = 10n ** 12n;
const TIMEOUT = 60_000; // each test reads past blocks through the fork

describe("v1.0.0 readers", () => {
  const pendingAt = async (client: Parameters<typeof fetchPendingSilo>[1], blockNumber: bigint) => {
    const [pendingSilo, ids] = await Promise.all([
      fetchPendingSilo({ address: vault }, client, { blockNumber }),
      fetchEpochAndSettleIds({ address: vault }, client, { blockNumber }),
    ]);
    return fetchPendingSettlement({ address: vault, pendingSilo, asset: weth, ...ids }, client, { blockNumber });
  };

  test.sequential("nothing proposed: standby amounts are left out and not onboarded", async ({ client }) => {
    const blockNumber = STANDBY_DEPOSIT;
    expect(await fetchStandbyPools({ address: vault }, client, { blockNumber })).toEqual({ assets: 3n * UNIT, shares: 0n });
    expect(await fetchReferencedProposal({ address: vault }, client, { blockNumber })).toBeNull();
    expect((await pendingAt(client, blockNumber)).assets).toBe(4n * UNIT);

    const standbyUser = await fetchUser(alice, vault, client, { blockNumber });
    expect(standbyUser.lastDepositRequestId).toBe(STANDBY_DEPOSIT_ID);
    expect(standbyUser.pendingDepositRequest).toBe(3n * UNIT);
    expect(standbyUser.hasDepositRequestOnboarded).toBe(false);
    expect((await fetchUser(sender, vault, client, { blockNumber })).hasDepositRequestOnboarded).toBe(false);
  }, TIMEOUT);

  test.sequential("a referenced proposal is read and freezes the requests", async ({ client }) => {
    const blockNumber = PROPOSE_WITH_REFERENCE;
    expect(await fetchReferencedProposal({ address: vault }, client, { blockNumber })).toEqual({
      referenceTotalAssets: 0n,
      newTotalAssets: 0n,
    });
    expect((await pendingAt(client, blockNumber)).assets).toBe(4n * UNIT);
    expect((await fetchUser(alice, vault, client, { blockNumber })).hasDepositRequestOnboarded).toBe(true);
    expect((await fetchUser(sender, vault, client, { blockNumber })).hasDepositRequestOnboarded).toBe(true);
  }, TIMEOUT);

  test.sequential("a request made after the proposal is not in the pending settlement", async ({ client }) => {
    const blockNumber = STANDBY_DEPOSIT_AFTER_PROPOSAL;
    expect((await pendingAt(client, blockNumber)).assets).toBe(4n * UNIT);
    expect((await fetchStandbyPools({ address: vault }, client, { blockNumber })).assets).toBe(5n * UNIT);
    expect((await fetchUser(bob, vault, client, { blockNumber })).hasDepositRequestOnboarded).toBe(false);
  }, TIMEOUT);

  test.sequential("a plain proposal replaces the referenced one", async ({ client }) => {
    const blockNumber = PROPOSE_PLAIN;
    expect(await fetchReferencedProposal({ address: vault }, client, { blockNumber })).toBeNull();
    expect((await pendingAt(client, blockNumber)).assets).toBe(4n * UNIT);
  }, TIMEOUT);

  test.sequential("a pick leaves the standby pool", async ({ client }) => {
    const pools = await fetchStandbyPools({ address: vault }, client, { blockNumber: SETTLE_DEPOSIT_WITH_PICK });
    expect(pools.assets).toBe(2n * UNIT);
  }, TIMEOUT);

  test.sequential("redeem side: standby shares are left out, then frozen by a proposal", async ({ client }) => {
    const quarter = (7n * UNIT) / 4n;
    let blockNumber = STANDBY_REDEEM;
    expect((await fetchStandbyPools({ address: vault }, client, { blockNumber })).shares).toBe(quarter);
    expect((await pendingAt(client, blockNumber)).shares).toBe(quarter);
    const standbyUser = await fetchUser(alice, vault, client, { blockNumber });
    expect(standbyUser.lastRedeemRequestId).toBe(STANDBY_REDEEM_ID);
    expect(standbyUser.hasRedeemRequestOnboarded).toBe(false);

    blockNumber = PROPOSE_FOR_REDEEM;
    expect((await pendingAt(client, blockNumber)).shares).toBe(quarter);
    expect((await fetchUser(alice, vault, client, { blockNumber })).hasRedeemRequestOnboarded).toBe(true);

    blockNumber = SETTLE_REDEEM_WITH_PARTIAL_PICK;
    expect((await fetchStandbyPools({ address: vault }, client, { blockNumber })).shares).toBe(quarter - quarter / 2n);
  }, TIMEOUT);

  test.sequential("fetchVault returns the v1.0.0 state", async ({ client }) => {
    // the fork block, after the last step: minimum deposit of 1 wei, transfers to allowed accounts only
    const v = await fetchVault(vault, client);
    expect(v.version).toBe(Version.v1_0_0);
    expect(v.syncMode).toBe(SyncMode.Both);
    expect(v.isSyncRedeemAllowed).toBe(true);
    expect(v.minDeposit).toBe(1n);
    expect(v.transferMode).toBe(TransferMode.AllowedOnly);
    expect(v.standbyAssets).toBe(2n * UNIT);
    expect(v.standbyShares).toBe((7n * UNIT) / 4n - (7n * UNIT) / 8n);
    expect(v.depositCherryPick).toBe(false);
    expect(v.redeemCherryPick).toBe(false);
    expect(v.pendingReferencedProposal).toBeNull();
    expect(v.liquidityBuffer).toBe(zeroAddress);
    expect(v.liquidityAccount).toBe(sender);

    expect((await fetchV100State({ address: vault }, client, { blockNumber: DEPOSIT_CHERRY_PICK_ON })).depositCherryPick).toBe(true);
    expect((await fetchV100State({ address: vault }, client, { blockNumber: PROPOSE_WITH_REFERENCE })).pendingReferencedProposal).not.toBeNull();
    const withAccount = await fetchV100State({ address: vault }, client, { blockNumber: LIQUIDITY_ACCOUNT_SET });
    expect(withAccount.liquidityAccount.toLowerCase()).toBe(bob);
  }, TIMEOUT);
});
