import type { Address, BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IDepositRequestPicked extends ILog {
  controller: Address;
  epochId: number;
  assets: BigIntish;
  remainingAssets: BigIntish;
}

export class DepositRequestPicked extends Log {
  public readonly name: 'DepositRequestPicked' = 'DepositRequestPicked';
  public readonly controller: Address;
  public readonly epochId: number;
  public readonly assets: bigint;
  public readonly remainingAssets: bigint;

  constructor({
    controller,
    epochId,
    assets,
    remainingAssets,
    ...args
  }: IDepositRequestPicked) {
    super(args);
    this.controller = controller;
    this.epochId = epochId;
    this.assets = BigInt(assets);
    this.remainingAssets = BigInt(remainingAssets);
  }
}
