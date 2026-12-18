import type { Address } from "../../types";
import { Log, type ILog } from "../Log";

interface ISubAccountOwnerRegistered extends ILog {
  owner: Address;
}

export class SubAccountOwnerRegistered extends Log {
  public readonly name: 'SubAccountOwnerRegistered' = 'SubAccountOwnerRegistered';
  public readonly owner: Address;

  constructor({
    owner,
    ...args
  }: ISubAccountOwnerRegistered) {
    super(args);
    this.owner = owner;
  }
}
