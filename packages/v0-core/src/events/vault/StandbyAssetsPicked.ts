import type { BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IStandbyAssetsPicked extends ILog {
  epochId: number;
  pickedAssets: BigIntish;
  standbyAssets: BigIntish;
}

export class StandbyAssetsPicked extends Log {
  public readonly name: 'StandbyAssetsPicked' = 'StandbyAssetsPicked';
  public readonly epochId: number;
  public readonly pickedAssets: bigint;
  public readonly standbyAssets: bigint;

  constructor({
    epochId,
    pickedAssets,
    standbyAssets,
    ...args
  }: IStandbyAssetsPicked) {
    super(args);
    this.epochId = epochId;
    this.pickedAssets = BigInt(pickedAssets);
    this.standbyAssets = BigInt(standbyAssets);
  }
}
