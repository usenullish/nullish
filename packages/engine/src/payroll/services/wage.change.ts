import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import type { LockStrength } from "drizzle-orm/pg-core";
import { getWage, insertWage, updateWage } from "../_helpers/wages";
import { StartEndService } from "./_start-end";

type Wage = Records["Payroll"]["Wages"]["Select"];
type InsertWage = Records["Payroll"]["Wages"]["Insert"];

type ChangeWageValues = Omit<InsertWage, "endOn" | "wageTypeId" | "recurrence">;

export type ChangeWageServiceArgs = DbUserContextArgs & { wageId: Wage["id"] };

export class ChangeWageService extends StartEndService<Wage, ChangeWageValues> {
  private constructor({ wageId, ...rest }: ChangeWageServiceArgs) {
    super({ id: wageId, ...rest });
  }

  static create(args: ChangeWageServiceArgs): ChangeWageService {
    return new this(args);
  }

  protected _get(args: { tx: Tx; id: Wage["id"]; lock: LockStrength }): Promise<Wage> {
    return getWage(args);
  }

  protected _updateEndOn({
    tx,
    id,
    endOn,
  }: {
    tx: Tx;
    id: Wage["id"];
    endOn: Date;
  }): Promise<Wage> {
    return updateWage({ tx, id, values: { endOn } });
  }

  protected _insert({
    tx,
    current,
    values,
  }: {
    tx: Tx;
    current: Wage;
    values: ChangeWageValues;
  }): Promise<Wage> {
    return insertWage({
      tx,
      values: {
        ...values,
        organizationId: current.organizationId,
        employmentId: current.employmentId,
        wageTypeId: current.wageTypeId,
        recurrence: current.recurrence,
      },
    });
  }
}
