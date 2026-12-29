import { DbUserContext } from "@usenullish/nullish-db";
import {
  isArrayAtLeastOne,
  isNullish,
  type Option,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type {
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListWithCountArgs,
  DbStoreInitArgs,
} from "../../store";
import { parseCount, parseQueryArgs } from "../../_query/helpers";
import { countPayslips, findPayslip, listPayslips } from "../_helpers/payslips";
import { loadPayslipSummaries } from "../_helpers/payslip-summaries";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];

export class DbPayslipSummaries extends DbUserContext {
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbPayslipSummaries {
    return new this(args);
  }

  find({ pKey: id }: { pKey: Payslip["id"] }): Promise<Result<Option<PayslipSummary>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<PayslipSummary>>(async (tx) => {
        const payslip = await findPayslip({ tx, id });

        if (isNullish(payslip)) {
          return undefined;
        }

        const [summary] = await loadPayslipSummaries({ tx, payslips: [payslip] });

        return summary;
      });
    });
  }
}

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

  list({
    pagination,
    sort,
    count,
  }: DbListWithCountArgs<string>): Promise<Result<DbListResult<PayslipSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Payslips.PayslipsSchema,
        pKey: DbSchema.Payroll.Payslips.PayslipsSchema.id,
      });

      const { mode: countMode } = parseCount(count);

      const args = { batchId: this.#batchId };

      return await this._withAuth<DbListResult<PayslipSummary>>(async (tx) => {
        const payslips = await listPayslips({ tx, ...args, ...queryArgs });

        const data = isArrayAtLeastOne(payslips)
          ? await loadPayslipSummaries({ tx, payslips })
          : [];

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countPayslips({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
