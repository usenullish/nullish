import {
  assertArrayAtMostOne,
  type Option,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { DbUserContext, selectMany } from "@usenullish/nullish-db";
import { DbView } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import { eq } from "drizzle-orm";
import type { DbStoreInitArgs } from "../../store";

type EmployeeAge = Views["Payroll"]["EmployeeAges"]["Select"];
type Employee = Records["Payroll"]["Employees"]["Select"];

const view = DbView.Payroll.EmployeeAges.EmployeeAgesView;

export class DbEmployeeAges extends DbUserContext {
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbEmployeeAges {
    return new this(args);
  }

  find({ pKey: employeeId }: { pKey: Employee["id"] }): Promise<Result<Option<EmployeeAge>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<EmployeeAge>>(async (tx) => {
        const ages = await selectMany({
          tx,
          table: view,
          schema: ViewsSchema.Payroll.EmployeeAgesView.SelectEmployeeAgesView,
          where: eq(view.employeeId, employeeId),
        });

        assertArrayAtMostOne(ages);

        const [age] = ages;
        return age;
      });
    });
  }
}
