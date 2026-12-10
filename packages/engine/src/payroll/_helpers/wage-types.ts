import {
  assertArrayAtMostOne,
  assertArrayExactlyOne,
  isArrayAtLeastOne,
  isNullish,
  nonNullish,
  type Option,
} from "@usenullish/nullish-common";
import { deleteMany, insertMany, selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { and, asc, eq, notInArray } from "drizzle-orm";

type SelectWageType = Composites["WageTypes"]["Select"];
type InsertWageType = Composites["WageTypes"]["Insert"];
type UpdateWageType = Composites["WageTypes"]["Update"];

type SelectRecordWageType = Records["Payroll"]["WageTypes"]["Select"];
type Contributions = SelectWageType["contributions"];

const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const contributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;

const listContributions = async ({
  tx,
  wageTypeId,
}: {
  tx: Tx;
  wageTypeId: SelectRecordWageType["id"];
}): Promise<Contributions> => {
  const rows = await selectMany({
    tx,
    table: contributionsTable,
    schema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypeContributionsSchema,
    where: eq(contributionsTable.wageTypeId, wageTypeId),
    orderBy: [asc(contributionsTable.contribution)],
  });

  return rows.map(({ contribution }) => contribution);
};

const insertContributions = async ({
  tx,
  wageType: { id: wageTypeId, organizationId },
  contributions,
}: {
  tx: Tx;
  wageType: SelectRecordWageType;
  contributions: Contributions;
}) => {
  if (!isArrayAtLeastOne(contributions)) {
    return;
  }

  await tx
    .insert(contributionsTable)
    .values(contributions.map((contribution) => ({ organizationId, wageTypeId, contribution })))
    .onConflictDoNothing({
      target: [contributionsTable.wageTypeId, contributionsTable.contribution],
    });
};

// TODO: findWageTypeById
export const findWageType = async ({
  tx,
  id,
}: {
  tx: Tx;
  id: SelectRecordWageType["id"];
}): Promise<Option<SelectWageType>> => {
  const wageTypes = await selectMany({
    tx,
    table: wageTypesTable,
    schema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema,
    where: eq(wageTypesTable.id, id),
  });

  assertArrayAtMostOne(wageTypes);

  const [wageType] = wageTypes;

  if (isNullish(wageType)) {
    return undefined;
  }

  const contributions = await listContributions({ tx, wageTypeId: wageType.id });

  return CompositesSchema.WageTypesSchema.SelectWageTypesSchema.parse({
    ...wageType,
    contributions,
  });
};

export const insertWageType = async ({
  tx,
  organizationId,
  values: { contributions, ...values },
}: {
  tx: Tx;
  organizationId: SelectRecordWageType["organizationId"];
  values: InsertWageType;
}): Promise<SelectWageType> => {
  const wageTypes = await insertMany({
    tx,
    table: wageTypesTable,
    values: { ...values, organizationId },
    returningSchema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema,
  });

  assertArrayExactlyOne(wageTypes);

  const [wageType] = wageTypes;

  await insertContributions({ tx, wageType, contributions });

  return CompositesSchema.WageTypesSchema.SelectWageTypesSchema.parse({
    ...wageType,
    contributions: await listContributions({ tx, wageTypeId: wageType.id }),
  });
};

export const updateWageType = async ({
  tx,
  id,
  values: { contributions, ...values },
}: {
  tx: Tx;
  id: SelectRecordWageType["id"];
  values: UpdateWageType;
}): Promise<SelectWageType> => {
  const wageTypes = await updateMany({
    tx,
    table: wageTypesTable,
    values,
    returningSchema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema,
    where: eq(wageTypesTable.id, id),
  });

  assertArrayExactlyOne(wageTypes);

  const [wageType] = wageTypes;

  if (nonNullish(contributions)) {
    await tx
      .delete(contributionsTable)
      .where(
        and(
          eq(contributionsTable.wageTypeId, id),
          isArrayAtLeastOne(contributions)
            ? notInArray(contributionsTable.contribution, contributions)
            : undefined,
        ),
      );

    await insertContributions({ tx, wageType, contributions });
  }

  return CompositesSchema.WageTypesSchema.SelectWageTypesSchema.parse({
    ...wageType,
    contributions: await listContributions({ tx, wageTypeId: id }),
  });
};

export const deleteWageType = async ({
  tx,
  id,
}: {
  tx: Tx;
  id: SelectRecordWageType["id"];
}): Promise<Option<SelectWageType>> => {
  const contributions = await listContributions({ tx, wageTypeId: id });

  const wageTypes = await deleteMany({
    tx,
    table: wageTypesTable,
    returningSchema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema,
    where: eq(wageTypesTable.id, id),
  });

  assertArrayAtMostOne(wageTypes);

  const [wageType] = wageTypes;

  if (isNullish(wageType)) {
    return undefined;
  }

  return CompositesSchema.WageTypesSchema.SelectWageTypesSchema.parse({
    ...wageType,
    contributions,
  });
};
