import type { BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IStandbySharesPicked extends ILog {
  epochId: number;
  pickedShares: BigIntish;
  standbyShares: BigIntish;
}

export class StandbySharesPicked extends Log {
  public readonly name: 'StandbySharesPicked' = 'StandbySharesPicked';
  public readonly epochId: number;
  public readonly pickedShares: bigint;
  public readonly standbyShares: bigint;

  constructor({
    epochId,
    pickedShares,
    standbyShares,
    ...args
  }: IStandbySharesPicked) {
    super(args);
    this.epochId = epochId;
    this.pickedShares = BigInt(pickedShares);
    this.standbyShares = BigInt(standbyShares);
  }
}
