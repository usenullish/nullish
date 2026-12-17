import {
  assertArrayExactlyOne,
  isNullish,
  notEmptyString,
  type Option,
} from "@usenullish/nullish-common";
import { selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, exists, inArray, isNull, or, type SQL } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type Employee = Records["Payroll"]["Employees"]["Select"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const organizationsTable = DbSchema.Core.Organizations.OrganizationsSchema;

export const getEmployee = async ({
  tx,
  id,
}: { tx: Tx } & Pick<Employee, "id">): Promise<Employee> => {
  const employees = await selectMany({
    tx,
    table: employeesTable,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: eq(employeesTable.id, id),
  });

  assertArrayExactlyOne(employees);

  const [employee] = employees;
  return employee;
};

export const buildEmployeesWhere = ({ search }: FilterEmployees): Option<SQL> =>
  notEmptyString(search)
    ? or(
        ilikeContains({ column: employeesTable.lastName, value: search }),
        ilikeContains({ column: employeesTable.firstName, value: search }),
        ilikeContains({ column: employeesTable.socialInsuranceNumber, value: search }),
      )
    : undefined;

export const listEmployees = async ({
  tx,
  organizationId,
  filters,
  ...queryArgs
}: {
  tx: Tx;
  organizationId: Employee["organizationId"];
  filters: Option<FilterEmployees>;
} & Required<SelectManyFilterArgs>): Promise<Employee[]> =>
  await selectMany({
    tx,
    table: employeesTable,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: and(
      eq(employeesTable.organizationId, organizationId),
      isNullish(filters) ? undefined : buildEmployeesWhere(filters),
    ),
    ...queryArgs,
  });

export const hasCertificateEmployeeWithoutSocialInsuranceNumber = async ({
  tx,
  organizationId,
  salaryCertificateIds,
}: {
  tx: Tx;
  organizationId: Employee["organizationId"];
  salaryCertificateIds: [
    Records["Payroll"]["SalaryCertificates"]["Select"]["id"],
    ...Records["Payroll"]["SalaryCertificates"]["Select"]["id"][],
  ];
}): Promise<boolean> => {
  const [result] = await tx
    .select({
      exists: exists(
        tx
          .select({ id: employeesTable.id })
          .from(employeesTable)
          .innerJoin(certificatesTable, eq(certificatesTable.employeeId, employeesTable.id))
          .where(
            and(
              eq(employeesTable.organizationId, organizationId),
              isNull(employeesTable.socialInsuranceNumber),
              inArray(certificatesTable.id, salaryCertificateIds),
            ),
          ),
      ).mapWith(Boolean),
    })
    .from(organizationsTable)
    .where(eq(organizationsTable.id, organizationId));

  return result?.exists === true;
};
