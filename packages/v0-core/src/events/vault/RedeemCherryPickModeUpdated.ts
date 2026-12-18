import { Log, type ILog } from "../Log";

interface IRedeemCherryPickModeUpdated extends ILog {
  enabled: boolean;
}

export class RedeemCherryPickModeUpdated extends Log {
  public readonly name: 'RedeemCherryPickModeUpdated' = 'RedeemCherryPickModeUpdated';
  public readonly enabled: boolean;

  constructor({
    enabled,
    ...args
  }: IRedeemCherryPickModeUpdated) {
    super(args);
    this.enabled = enabled;
  }
}
