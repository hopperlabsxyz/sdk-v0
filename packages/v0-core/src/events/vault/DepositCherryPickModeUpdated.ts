import { Log, type ILog } from "../Log";

interface IDepositCherryPickModeUpdated extends ILog {
  enabled: boolean;
}

export class DepositCherryPickModeUpdated extends Log {
  public readonly name: 'DepositCherryPickModeUpdated' = 'DepositCherryPickModeUpdated';
  public readonly enabled: boolean;

  constructor({
    enabled,
    ...args
  }: IDepositCherryPickModeUpdated) {
    super(args);
    this.enabled = enabled;
  }
}
