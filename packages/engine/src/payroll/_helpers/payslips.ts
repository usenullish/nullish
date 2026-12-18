import {
  assertArrayAtMostOne,
  assertArrayExactlyOne,
  assertNonNullish,
  type Option,
} from "@usenullish/nullish-common";
import { type SelectManyFilterArgs, selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type UpdatePayslip = Records["Payroll"]["Payslips"]["Update"];
type PayslipAggregates = Records["Payroll"]["PayslipAggregates"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const aggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;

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

export const listPayslipsByIds = async ({
  tx,
  batchId,
  ids,
}: {
  tx: Tx;
  batchId: Payslip["batchId"];
  ids: [Payslip["id"], ...Payslip["id"][]];
}): Promise<Payslip[]> =>
  await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: and(eq(payslipsTable.batchId, batchId), inArray(payslipsTable.id, ids)),
  });

export const listPayslipsByBankRelations = async ({
  tx,
  organizationId,
  bankRelationIds,
  statuses,
}: {
  tx: Tx;
  organizationId: Payslip["organizationId"];
  bankRelationIds: [
    NonNullable<Payslip["bankRelationId"]>,
    ...NonNullable<Payslip["bankRelationId"]>[],
  ];
  statuses: [Payslip["status"], ...Payslip["status"][]];
}): Promise<Payslip[]> =>
  await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: and(
      eq(payslipsTable.organizationId, organizationId),
      inArray(payslipsTable.status, statuses),
      inArray(payslipsTable.bankRelationId, bankRelationIds),
    ),
  });

export const getPayslip = async ({
  tx,
  id,
  lock,
}: { tx: Tx; lock?: LockStrength } & Pick<Payslip, "id">): Promise<Payslip> => {
  const payslips = await selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: eq(payslipsTable.id, id),
    lock,
  });

  assertArrayExactlyOne(payslips);

  const [payslip] = payslips;
  return payslip;
};

export const getPayslipAggregates = async ({
  tx,
  payslipId,
}: { tx: Tx } & Pick<PayslipAggregates, "payslipId">): Promise<PayslipAggregates> => {
  const aggregates = await selectMany({
    tx,
    table: aggregatesTable,
    schema: RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema,
    where: eq(aggregatesTable.payslipId, payslipId),
  });

  assertArrayExactlyOne(aggregates);

  const [payslipAggregates] = aggregates;
  return payslipAggregates;
};

export const updatePayslip = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  values: Partial<UpdatePayslip>;
} & Pick<Payslip, "id">): Promise<Payslip> => {
  const payslips = await updateMany<Payslip, Db["Payroll"]["Payslips"]>({
    tx,
    table: payslipsTable,
    values,
    returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: eq(payslipsTable.id, id),
  });

  assertArrayExactlyOne(payslips);

  const [payslip] = payslips;
  return payslip;
};

export const updatePayslipsStatus = async ({
  tx,
  batchId,
  ids,
  from,
  to,
}: {
  tx: Tx;
  ids: [Payslip["id"], ...Payslip["id"][]];
  from: Payslip["status"];
  to: Payslip["status"];
} & Pick<Payslip, "batchId">): Promise<Payslip[]> => {
  const where = and(
    eq(payslipsTable.batchId, batchId),
    inArray(payslipsTable.id, ids),
    eq(payslipsTable.status, from),
  );

  assertNonNullish(where);

  return await updateMany<Payslip, Db["Payroll"]["Payslips"]>({
    tx,
    table: payslipsTable,
    values: { status: to },
    returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where,
  });
};
