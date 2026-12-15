import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";

type SelectPayslipIndividualContribution =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];
type UpdatePayslipIndividualContribution =
  Records["Payroll"]["PayslipIndividualContributions"]["Update"];

const payslipIndividualContributionsTable =
  DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;

export const updatePayslipIndividualContribution = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  id: SelectPayslipIndividualContribution["id"];
  values: UpdatePayslipIndividualContribution;
}): Promise<SelectPayslipIndividualContribution> => {
  const contributions = await updateMany<
    SelectPayslipIndividualContribution,
    Db["Payroll"]["PayslipIndividualContributions"]
  >({
    tx,
    table: payslipIndividualContributionsTable,
    values,
    returningSchema:
      RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema,
    where: eq(payslipIndividualContributionsTable.id, id),
  });

  assertArrayExactlyOne(contributions);

  const [contribution] = contributions;
  return contribution;
};
