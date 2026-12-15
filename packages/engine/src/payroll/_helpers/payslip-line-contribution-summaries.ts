import { isNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import type { Tx } from "@usenullish/nullish-db";
import {
  DbView,
  PayslipContributionPayer,
  PayslipLineContributionType,
  type QueryPagination,
} from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { and, asc, count, desc, eq, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipLineContributionSummary = Composites["PayslipLineContributionSummaries"]["Select"];
type FilterPayslipLineContributionSummaries =
  Composites["PayslipLineContributionSummaries"]["Filter"];
type Payer = PayslipLineContributionSummary["employee"];

const view = DbView.Payroll.PayslipLinesContributions.PayslipLinesContributionsView;

export const payslipLineContributionSummariesSortFields = {
  type: view.type,
  wageTypeId: view.wageTypeId,
  quantity: view.quantity,
  unitPrice: view.unitPrice,
  contributionType: view.contributionType,
  contribution: view.contribution,
  rate: view.rate,
  base: view.base,
};

const payerValue = <T>({
  payer,
  column,
  alias,
}: {
  payer: SQL;
  column: AnyPgColumn;
  alias: string;
}) =>
  sql<Nullable<T>>`(ARRAY_AGG(${column} ORDER BY ${view.id}) FILTER (WHERE ${payer}))[1]`
    .mapWith(column)
    .as(alias);

const payerAmount = ({ payer, alias }: { payer: SQL; alias: string }) =>
  sql<Nullable<NonNullable<Payer["amount"]>>>`SUM(${view.amount}) FILTER (WHERE ${payer})`
    .mapWith(view.amount)
    .as(alias);

const employee = sql`${view.payer} IS DISTINCT FROM ${PayslipContributionPayer.EMPLOYER}`;
const employer = sql`${view.payer} = ${PayslipContributionPayer.EMPLOYER}`;

const payerFields = ({ payer, prefix }: { payer: SQL; prefix: string }) => ({
  id: payerValue<NonNullable<Payer["id"]>>({ payer, column: view.id, alias: `${prefix}_id` }),
  amount: payerAmount({ payer, alias: `${prefix}_amount` }),
  createdAt: payerValue<NonNullable<Payer["createdAt"]>>({
    payer,
    column: view.createdAt,
    alias: `${prefix}_created_at`,
  }),
  updatedAt: payerValue<NonNullable<Payer["updatedAt"]>>({
    payer,
    column: view.updatedAt,
    alias: `${prefix}_updated_at`,
  }),
  version: payerValue<NonNullable<Payer["version"]>>({
    payer,
    column: view.version,
    alias: `${prefix}_version`,
  }),
});

const payers = {
  employee: payerFields({ payer: employee, prefix: "employee" }),
  employer: payerFields({ payer: employer, prefix: "employer" }),
};

type Field = keyof typeof payslipLineContributionSummariesSortFields;

const groupBy = [
  view.type,
  sql`CASE WHEN ${view.type} = ${PayslipLineContributionType.LINE} THEN ${view.id} END`,
  view.wageTypeId,
  view.quantity,
  view.unitPrice,
  view.contributionType,
  view.contribution,
  view.rate,
  view.base,
];

interface PayslipLineContributionSummariesArgs {
  tx: Tx;
  payslipId: Payslip["id"];
  filters: Option<FilterPayslipLineContributionSummaries>;
}

const where = ({ payslipId, filters }: Omit<PayslipLineContributionSummariesArgs, "tx">) =>
  and(
    eq(view.payslipId, payslipId),
    isNullish(filters?.type) ? undefined : eq(view.type, filters.type),
  );

export const listPayslipLineContributionSummaries = async ({
  tx,
  sort: { field, direction },
  pagination: { limit, offset },
  ...args
}: PayslipLineContributionSummariesArgs & {
  sort: { field: Field; direction: "asc" | "desc" };
  pagination: QueryPagination;
}): Promise<PayslipLineContributionSummary[]> => {
  const order = direction === "asc" ? asc : desc;

  const rows = await tx
    .select({ ...payslipLineContributionSummariesSortFields, ...payers })
    .from(view)
    .where(where(args))
    .groupBy(...groupBy)
    .orderBy(
      order(payslipLineContributionSummariesSortFields[field]),
      desc(payers.employee.id),
      desc(payers.employer.id),
    )
    .limit(limit)
    .offset(offset);

  return rows.map((row) =>
    CompositesSchema.PayslipLineContributionSummariesSchema.SelectPayslipLineContributionSummariesSchema.parse(
      row,
    ),
  );
};

export const countPayslipLineContributionSummaries = async ({
  tx,
  ...args
}: PayslipLineContributionSummariesArgs): Promise<number> => {
  const summaries = tx
    .select({ type: view.type })
    .from(view)
    .where(where(args))
    .groupBy(...groupBy)
    .as("summaries");

  const [row] = await tx.select({ total: count() }).from(summaries);

  return row?.total ?? 0;
};
