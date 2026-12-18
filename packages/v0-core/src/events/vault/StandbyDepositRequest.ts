import type { Address, BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IStandbyDepositRequest extends ILog {
  controller: Address;
  epochId: number;
  assets: BigIntish;
  totalStandbyAssets: BigIntish;
}

export class StandbyDepositRequest extends Log {
  public readonly name: 'StandbyDepositRequest' = 'StandbyDepositRequest';
  public readonly controller: Address;
  public readonly epochId: number;
  public readonly assets: bigint;
  public readonly totalStandbyAssets: bigint;

  constructor({
    controller,
    epochId,
    assets,
    totalStandbyAssets,
    ...args
  }: IStandbyDepositRequest) {
    super(args);
    this.controller = controller;
    this.epochId = epochId;
    this.assets = BigInt(assets);
    this.totalStandbyAssets = BigInt(totalStandbyAssets);
  }
}
