import type { Address } from "../../types";
import { Log, type ILog } from "../Log";

interface ILiquidityAccountUpdated extends ILog {
  oldAccount: Address;
  newAccount: Address;
}

export class LiquidityAccountUpdated extends Log {
  public readonly name: 'LiquidityAccountUpdated' = 'LiquidityAccountUpdated';
  public readonly oldAccount: Address;
  public readonly newAccount: Address;

  constructor({
    oldAccount,
    newAccount,
    ...args
  }: ILiquidityAccountUpdated) {
    super(args);
    this.oldAccount = oldAccount;
    this.newAccount = newAccount;
  }
}
