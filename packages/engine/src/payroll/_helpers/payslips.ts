import { assertArrayAtMostOne, type Option } from "@usenullish/nullish-common";
import { type SelectManyFilterArgs, selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";

type Payslip = Records["Payroll"]["Payslips"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;

export const findPayslip = async ({
  tx,
  id,
}: { tx: Tx } & Pick<Payslip, "id">): Promise<Option<Payslip>> => {
  const payslips = await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: eq(payslipsTable.id, id),
  });

  assertArrayAtMostOne(payslips);

  const [payslip] = payslips;
  return payslip;
};

export const listPayslips = async ({
  tx,
  batchId,
  ...queryArgs
}: { tx: Tx } & Pick<Payslip, "batchId"> & Required<SelectManyFilterArgs>): Promise<Payslip[]> =>
  await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: eq(payslipsTable.batchId, batchId),
    ...queryArgs,
  });
