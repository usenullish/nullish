import { DbUserContext } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listPayslipSummaries } from "../_helpers/payslip-summaries";

type Batch = Records["Payroll"]["Batches"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];

export class DbCollectionPayslipSummaries extends DbUserContext {
  readonly #batchId: Batch["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.Payslips.PayslipsSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<Batch["id"]>) {
    super(args);

    this.#batchId = args.foreignKeyId;
  }

  static create(args: DbCollectionStoreInitArgs<Batch["id"]>): DbCollectionPayslipSummaries {
    return new this(args);
  }

  list({ pagination, sort }: DbListArgs<string>): Promise<Result<DbListResult<PayslipSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Payslips.PayslipsSchema,
        pKey: DbSchema.Payroll.Payslips.PayslipsSchema.id,
      });

      return await this._withAuth<DbListResult<PayslipSummary>>(async (tx) => {
        const data = await listPayslipSummaries({ tx, batchId: this.#batchId, ...queryArgs });

        return { data };
      });
    });
  }
}
