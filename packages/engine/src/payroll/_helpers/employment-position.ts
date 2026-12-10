import { assertArrayExactlyOne, isArrayAtLeastOne } from "@usenullish/nullish-common";
import { selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { asc, eq, inArray } from "drizzle-orm";

type SelectEmploymentPosition = Composites["EmploymentPosition"]["Select"];
type InsertEmploymentPosition = Composites["EmploymentPosition"]["Insert"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;

const listOrderedPositions = async ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: [
    SelectEmploymentPosition["employment"]["id"],
    ...SelectEmploymentPosition["employment"]["id"][],
  ];
}) =>
  await selectMany({
    tx,
    table: positionsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    where: inArray(positionsTable.employmentId, employmentIds),
    orderBy: [asc(positionsTable.startOn)],
  });

export const listEmploymentPositions = async ({
  tx,
  organizationId,
  ...queryArgs
}: {
  tx: Tx;
  organizationId: SelectEmploymentPosition["employment"]["organizationId"];
} & Required<SelectManyFilterArgs>): Promise<SelectEmploymentPosition[]> => {
  const employments = await selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: eq(employmentsTable.organizationId, organizationId),
    ...queryArgs,
  });

  const employmentIds = employments.map(({ id }) => id);

  if (!isArrayAtLeastOne(employmentIds)) {
    return [];
  }

  const positions = await listOrderedPositions({ tx, employmentIds });

  return employments.map((employment) =>
    CompositesSchema.EmploymentPositionSchema.SelectEmploymentPositionSchema.parse({
      employment,
      positions: positions.filter(({ employmentId }) => employmentId === employment.id),
    }),
  );
};

export const insertEmploymentPosition = async ({
  tx,
  values: { employment: employmentToInsert, position: positionToInsert },
}: {
  tx: Tx;
  values: {
    employment: InsertEmploymentPosition["employment"] & {
      organizationId: SelectEmploymentPosition["employment"]["organizationId"];
    };
    position: InsertEmploymentPosition["position"];
  };
}): Promise<SelectEmploymentPosition> => {
  const employments = await tx.insert(employmentsTable).values(employmentToInsert).returning();

  assertArrayExactlyOne(employments);

  const [employment] = employments;

  const positions = await tx
    .insert(positionsTable)
    .values({
      ...positionToInsert,
      organizationId: employment.organizationId,
      employmentId: employment.id,
      startOn: employment.startOn,
      endOn: employment.endOn,
    })
    .returning();

  assertArrayExactlyOne(positions);

  return CompositesSchema.EmploymentPositionSchema.SelectEmploymentPositionSchema.parse({
    employment,
    positions,
  });
};
