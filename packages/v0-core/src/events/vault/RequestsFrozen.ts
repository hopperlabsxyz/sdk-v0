import { Log, type ILog } from "../Log";

interface IRequestsFrozen extends ILog {
  depositEpochId: number;
  redeemEpochId: number;
}

export class RequestsFrozen extends Log {
  public readonly name: 'RequestsFrozen' = 'RequestsFrozen';
  public readonly depositEpochId: number;
  public readonly redeemEpochId: number;

  constructor({
    depositEpochId,
    redeemEpochId,
    ...args
  }: IRequestsFrozen) {
    super(args);
    this.depositEpochId = depositEpochId;
    this.redeemEpochId = redeemEpochId;
  }
}
