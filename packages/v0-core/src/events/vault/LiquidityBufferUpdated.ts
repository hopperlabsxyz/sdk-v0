import type { Address } from "../../types";
import { Log, type ILog } from "../Log";

interface ILiquidityBufferUpdated extends ILog {
  oldBuffer: Address;
  newBuffer: Address;
}

export class LiquidityBufferUpdated extends Log {
  public readonly name: 'LiquidityBufferUpdated' = 'LiquidityBufferUpdated';
  public readonly oldBuffer: Address;
  public readonly newBuffer: Address;

  constructor({
    oldBuffer,
    newBuffer,
    ...args
  }: ILiquidityBufferUpdated) {
    super(args);
    this.oldBuffer = oldBuffer;
    this.newBuffer = newBuffer;
  }
}
