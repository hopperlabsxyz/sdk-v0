import type { TransferMode } from "../../vault";
import { Log, type ILog } from "../Log";

interface ITransferModeUpdated extends ILog {
  newMode: TransferMode;
}

export class TransferModeUpdated extends Log {
  public readonly name: 'TransferModeUpdated' = 'TransferModeUpdated';
  public readonly newMode: TransferMode;

  constructor({
    newMode,
    ...args
  }: ITransferModeUpdated) {
    super(args);
    this.newMode = newMode;
  }
}
