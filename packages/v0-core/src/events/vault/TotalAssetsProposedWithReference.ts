import type { BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface ITotalAssetsProposedWithReference extends ILog {
  referenceTotalAssets: BigIntish;
  newTotalAssets: BigIntish;
}

export class TotalAssetsProposedWithReference extends Log {
  public readonly name: 'TotalAssetsProposedWithReference' = 'TotalAssetsProposedWithReference';
  public readonly referenceTotalAssets: bigint;
  public readonly newTotalAssets: bigint;

  constructor({
    referenceTotalAssets,
    newTotalAssets,
    ...args
  }: ITotalAssetsProposedWithReference) {
    super(args);
    this.referenceTotalAssets = BigInt(referenceTotalAssets);
    this.newTotalAssets = BigInt(newTotalAssets);
  }
}
