import type { Address, BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IStandbyRedeemRequest extends ILog {
  controller: Address;
  epochId: number;
  shares: BigIntish;
  totalStandbyShares: BigIntish;
}

export class StandbyRedeemRequest extends Log {
  public readonly name: 'StandbyRedeemRequest' = 'StandbyRedeemRequest';
  public readonly controller: Address;
  public readonly epochId: number;
  public readonly shares: bigint;
  public readonly totalStandbyShares: bigint;

  constructor({
    controller,
    epochId,
    shares,
    totalStandbyShares,
    ...args
  }: IStandbyRedeemRequest) {
    super(args);
    this.controller = controller;
    this.epochId = epochId;
    this.shares = BigInt(shares);
    this.totalStandbyShares = BigInt(totalStandbyShares);
  }
}
