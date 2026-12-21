import type { Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbListArgs, DbListResult, DbStoreInitArgs } from "../../store";
import type { DbRecordsSortField } from "../../_records/records";
import { DbReadonlyRecords } from "../../_records/readonly-records";

type SelectStatutoryContributionRates = Records["Payroll"]["StatutoryContributionRates"]["Select"];
type StatutoryContributionRatesSortField = DbRecordsSortField<
  Db["Payroll"]["StatutoryContributionRates"]
>;

export class DbStatutoryContributionRates extends DbReadonlyRecords<
  "id",
  Db["Payroll"]["StatutoryContributionRates"]
> {
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema,
      pKey: "id",
    });
  }

  static create(args: DbStoreInitArgs): DbStatutoryContributionRates {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<StatutoryContributionRatesSortField>): Promise<
    Result<DbListResult<SelectStatutoryContributionRates>>
  > {
    return this._query({
      schema: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema,
      pagination,
      sort,
    });
  }
}
