import { type DbUserContextArgs } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { getWage, insertWage, updateWage } from "../../_helpers/wages";
import { ServiceContext } from "../../../_service/service";

type Wage = Records["Payroll"]["Wages"]["Select"];
type InsertWage = Records["Payroll"]["Wages"]["Insert"];

export type ChangeWageServiceArgs = DbUserContextArgs & { wageId: Wage["id"] };

export class ChangeWageService extends ServiceContext {
  readonly #wageId: Wage["id"];

  private constructor({ wageId, ...rest }: ChangeWageServiceArgs) {
    super(rest);

    this.#wageId = wageId;
  }

  static create(args: ChangeWageServiceArgs): ChangeWageService {
    return new this(args);
  }

  change({ values }: { values: Omit<InsertWage, "endOn" | "wageTypeId"> }): Promise<Result<Wage>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const wage = await getWage({
          tx,
          id: this.#wageId,
          lock: "no key update",
        });

        await updateWage({
          tx,
          id: wage.id,
          values: { endOn: this.#dayBefore(values.startOn) },
        });

        return await insertWage({
          tx,
          values: {
            ...values,
            organizationId: wage.organizationId,
            employmentId: wage.employmentId,
            wageTypeId: wage.wageTypeId,
          },
        });
      });
    });
  }

  // TODO: duplicated and to be replaced
  #dayBefore(date: Date): Date {
    const dayBefore = new Date(date);
    dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
    return dayBefore;
  }
}
