import {
  assertArrayExactlyOne,
  isNullish,
  notEmptyString,
  type Option,
} from "@usenullish/nullish-common";
import {
  countMany,
  existsMany,
  selectMany,
  type SelectManyFilterArgs,
  type Tx,
} from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray, isNull, or, type SQL } from "drizzle-orm";
import { ilikeContains } from "../../_query/helpers";

type Employee = Records["Payroll"]["Employees"]["Select"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;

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

interface OrganizationEmployeesArgs {
  organizationId: Employee["organizationId"];
  filters: Option<FilterEmployees>;
}

const buildOrganizationEmployeesWhere = ({
  organizationId,
  filters,
}: OrganizationEmployeesArgs): Option<SQL> =>
  and(
    eq(employeesTable.organizationId, organizationId),
    isNullish(filters) ? undefined : buildEmployeesWhere(filters),
  );

export const listEmployees = async ({
  tx,
  organizationId,
  filters,
  ...queryArgs
}: {
  tx: Tx;
} & OrganizationEmployeesArgs &
  Required<SelectManyFilterArgs>): Promise<Employee[]> =>
  await selectMany({
    tx,
    table: employeesTable,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: buildOrganizationEmployeesWhere({ organizationId, filters }),
    ...queryArgs,
  });

export const countEmployees = async ({
  tx,
  ...args
}: { tx: Tx } & OrganizationEmployeesArgs): Promise<number> =>
  await countMany({
    tx,
    table: employeesTable,
    where: buildOrganizationEmployeesWhere(args),
  });

export const hasEmployeeWithoutSocialInsuranceNumber = ({
  tx,
  organizationId,
  employeeIds,
}: {
  tx: Tx;
  organizationId: Employee["organizationId"];
  employeeIds: [Employee["id"], ...Employee["id"][]];
}): Promise<boolean> =>
  existsMany({
    tx,
    table: employeesTable,
    where: and(
      eq(employeesTable.organizationId, organizationId),
      inArray(employeesTable.id, employeeIds),
      isNull(employeesTable.socialInsuranceNumber),
    ),
  });
