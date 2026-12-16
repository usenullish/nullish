import { isArrayAtLeastOne, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext } from "@usenullish/nullish-db";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListArgs } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import {
  listSalaryCertificates,
  loadSalaryCertificateSummaries,
} from "../_helpers/salary-certificate-summaries";

type SalaryCertificateSummary = Composites["SalaryCertificateSummaries"]["Select"];

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];

export class DbCollectionSalaryCertificateSummaries extends DbUserContext {
  readonly #employeeId: SelectEmployees["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema)) as [
      string,
      ...string[],
    ],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectEmployees["id"]>) {
    super(args);

    this.#employeeId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectEmployees["id"]>,
  ): DbCollectionSalaryCertificateSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<string>): Promise<Result<DbListResult<SalaryCertificateSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema,
        pKey: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema.id,
      });

      return await this._withAuth<DbListResult<SalaryCertificateSummary>>(async (tx) => {
        const certificates = await listSalaryCertificates({
          tx,
          employeeId: this.#employeeId,
          ...queryArgs,
        });

        if (!isArrayAtLeastOne(certificates)) {
          return { data: [] };
        }

        const data = await loadSalaryCertificateSummaries({ tx, certificates });

        return { data };
      });
    });
  }
}
