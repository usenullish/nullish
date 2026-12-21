import { DbUserContext, type DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Reports, ReportsSchema } from "@usenullish/nullish-schema/reports";
import type { DbListArgs } from "../../store";
import {
  listInsuranceDeclarationLines,
  totalInsuranceDeclaration,
} from "../_helpers/insurance-declaration";

type OrganizationId = Records["Core"]["Organizations"]["Select"]["id"];
type InsuranceDeclarationSortField = Reports["InsuranceDeclaration"]["SortField"];

export type InsuranceDeclarationReportArgs = DbUserContextArgs & {
  organizationId: OrganizationId;
};

export class InsuranceDeclarationReport extends DbUserContext {
  readonly #organizationId: OrganizationId;
  readonly #queryArgsSchema = queryArgsSchema(
    ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationSortFieldSchema.options as [
      InsuranceDeclarationSortField,
      ...InsuranceDeclarationSortField[],
    ],
  );

  private constructor({ organizationId, ...rest }: InsuranceDeclarationReportArgs) {
    super(rest);

    this.#organizationId = organizationId;
  }

  static create(args: InsuranceDeclarationReportArgs): InsuranceDeclarationReport {
    return new this(args);
  }

  list({
    year,
    insurance,
    pagination,
    sort,
  }: Reports["InsuranceDeclaration"]["Args"] & DbListArgs<string>): Promise<
    Result<Reports["InsuranceDeclaration"]["Result"]>
  > {
    return tryCatch(async () => {
      const declarationArgs =
        ReportsSchema.InsuranceDeclarationSchema.InsuranceDeclarationArgsSchema.parse({
          year,
          insurance,
        });

      const queryArgs = this.#queryArgsSchema.parse({ pagination, sort });

      return await this._withAuth(async (tx) => {
        const lines = await listInsuranceDeclarationLines({
          tx,
          organizationId: this.#organizationId,
          ...declarationArgs,
          ...queryArgs,
        });

        const totals = await totalInsuranceDeclaration({
          tx,
          organizationId: this.#organizationId,
          ...declarationArgs,
        });

        return { lines, totals };
      });
    });
  }
}
