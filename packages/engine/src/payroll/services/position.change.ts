import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import type { LockStrength } from "drizzle-orm/pg-core";
import { getPosition, insertPosition, updatePosition } from "../_helpers/positions";
import { StartEndService } from "./_start-end";

type Position = Records["Payroll"]["Positions"]["Select"];
type InsertPosition = Records["Payroll"]["Positions"]["Insert"];

type ChangePositionValues = Omit<InsertPosition, "endOn">;

export type ChangePositionServiceArgs = DbUserContextArgs & { positionId: Position["id"] };

export class ChangePositionService extends StartEndService<Position, ChangePositionValues> {
  private constructor({ positionId, ...rest }: ChangePositionServiceArgs) {
    super({ id: positionId, ...rest });
  }

  static create(args: ChangePositionServiceArgs): ChangePositionService {
    return new this(args);
  }

  protected _get(args: { tx: Tx; id: Position["id"]; lock: LockStrength }): Promise<Position> {
    return getPosition(args);
  }

  protected _updateEndOn({
    tx,
    id,
    endOn,
  }: {
    tx: Tx;
    id: Position["id"];
    endOn: Date;
  }): Promise<Position> {
    return updatePosition({ tx, id, values: { endOn } });
  }

  protected _insert({
    tx,
    current,
    values,
  }: {
    tx: Tx;
    current: Position;
    values: ChangePositionValues;
  }): Promise<Position> {
    return insertPosition({
      tx,
      values: {
        ...values,
        organizationId: current.organizationId,
        employmentId: current.employmentId,
      },
    });
  }
}
