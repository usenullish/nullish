import { DbUserContext, type DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Reports, ReportsSchema } from "@usenullish/nullish-schema/reports";
import type { DbListArgs } from "../../store";
import { listSalaryDeclarationLines, totalSalaryDeclaration } from "../_helpers/salary-declaration";

type OrganizationId = Records["Core"]["Organizations"]["Select"]["id"];
type SalaryDeclarationSortField = Reports["SalaryDeclaration"]["SortField"];

export type SalaryDeclarationReportArgs = DbUserContextArgs & {
  organizationId: OrganizationId;
};

export class SalaryDeclarationReport extends DbUserContext {
  readonly #organizationId: OrganizationId;
  readonly #queryArgsSchema = queryArgsSchema(
    ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationSortFieldSchema.options as [
      SalaryDeclarationSortField,
      ...SalaryDeclarationSortField[],
    ],
  );

  private constructor({ organizationId, ...rest }: SalaryDeclarationReportArgs) {
    super(rest);

    this.#organizationId = organizationId;
  }

  static create(args: SalaryDeclarationReportArgs): SalaryDeclarationReport {
    return new this(args);
  }

  list({
    year,
    pagination,
    sort,
  }: Reports["SalaryDeclaration"]["Args"] & DbListArgs<string>): Promise<
    Result<Reports["SalaryDeclaration"]["Result"]>
  > {
    return tryCatch(async () => {
      const declarationArgs =
        ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationArgsSchema.parse({ year });

      const queryArgs = this.#queryArgsSchema.parse({ pagination, sort });

      return await this._withAuth(async (tx) => {
        const lines = await listSalaryDeclarationLines({
          tx,
          organizationId: this.#organizationId,
          ...declarationArgs,
          ...queryArgs,
        });

        const totals = await totalSalaryDeclaration({
          tx,
          organizationId: this.#organizationId,
          ...declarationArgs,
        });

        return { lines, totals };
      });
    });
  }
}
