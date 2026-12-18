import type { BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IMinDepositUpdated extends ILog {
  previousMinDeposit: BigIntish;
  minDeposit: BigIntish;
}

export class MinDepositUpdated extends Log {
  public readonly name: 'MinDepositUpdated' = 'MinDepositUpdated';
  public readonly previousMinDeposit: bigint;
  public readonly minDeposit: bigint;

  constructor({
    previousMinDeposit,
    minDeposit,
    ...args
  }: IMinDepositUpdated) {
    super(args);
    this.previousMinDeposit = BigInt(previousMinDeposit);
    this.minDeposit = BigInt(minDeposit);
  }
}
