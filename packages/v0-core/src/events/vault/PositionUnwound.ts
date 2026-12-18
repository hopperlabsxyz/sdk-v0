import type { Address, BigIntish } from "../../types";
import { Log, type ILog } from "../Log";

interface IPositionUnwound extends ILog {
  buffer: Address;
  account: Address;
  assets: BigIntish;
  shares: BigIntish;
}

export class PositionUnwound extends Log {
  public readonly name: 'PositionUnwound' = 'PositionUnwound';
  public readonly buffer: Address;
  public readonly account: Address;
  public readonly assets: bigint;
  public readonly shares: bigint;

  constructor({
    buffer,
    account,
    assets,
    shares,
    ...args
  }: IPositionUnwound) {
    super(args);
    this.buffer = buffer;
    this.account = account;
    this.assets = BigInt(assets);
    this.shares = BigInt(shares);
  }
}
