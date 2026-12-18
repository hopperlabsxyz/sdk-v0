import type { Address, BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IRedeemRequestPicked extends ILog {
  controller: Address;
  epochId: number;
  shares: BigIntish;
  remainingShares: BigIntish;
}

export class RedeemRequestPicked extends Log {
  public readonly name: 'RedeemRequestPicked' = 'RedeemRequestPicked';
  public readonly controller: Address;
  public readonly epochId: number;
  public readonly shares: bigint;
  public readonly remainingShares: bigint;

  constructor({
    controller,
    epochId,
    shares,
    remainingShares,
    ...args
  }: IRedeemRequestPicked) {
    super(args);
    this.controller = controller;
    this.epochId = epochId;
    this.shares = BigInt(shares);
    this.remainingShares = BigInt(remainingShares);
  }
}
