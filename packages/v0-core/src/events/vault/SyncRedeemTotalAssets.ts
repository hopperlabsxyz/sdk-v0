import type { BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface ISyncRedeemTotalAssets extends ILog {
  assetsWithoutHaircut: BigIntish;
}

export class SyncRedeemTotalAssets extends Log {
  public readonly name: 'SyncRedeemTotalAssets' = 'SyncRedeemTotalAssets';
  public readonly assetsWithoutHaircut: bigint;

  constructor({
    assetsWithoutHaircut,
    ...args
  }: ISyncRedeemTotalAssets) {
    super(args);
    this.assetsWithoutHaircut = BigInt(assetsWithoutHaircut);
  }
}
