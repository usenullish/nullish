import { firstDayOfYearFromYear, lastDayOfYearFromYear } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import {
  DbSchema,
  DbView,
  PayslipStatus,
  SALARY_CERTIFICATE_KIND_BOXES,
} from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import { and, eq, gte, inArray, isNull, lte, max, min, or, sql } from "drizzle-orm";
import * as z from "zod";

type Payload = Jobs["PdfSalaryCertificates"]["Payload"];
type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];
type SalaryCertificateAttributes = Records["Payroll"]["SalaryCertificateAttributes"]["Select"];
type SalaryCertificateBox = Views["Payroll"]["SalaryCertificateBoxes"]["Select"];
type Employee = Records["Payroll"]["Employees"]["Select"];

const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;
const boxesView = DbView.Payroll.SalaryCertificateBoxes.SalaryCertificateBoxesView;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const linesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;

export const listSalaryCertificates = ({
  tx,
  organizationId,
  year,
  employeeIds,
}: { tx: Tx } & Pick<Payload, "organizationId" | "year" | "employeeIds">): Promise<
  SalaryCertificate[]
> =>
  selectMany({
    tx,
    table: certificatesTable,
    schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    where: and(
      eq(certificatesTable.organizationId, organizationId),
      eq(certificatesTable.year, year),
      inArray(certificatesTable.employeeId, employeeIds),
    ),
  });

export const listSalaryCertificateAttributes = ({
  tx,
  salaryCertificateIds,
}: {
  tx: Tx;
  salaryCertificateIds: SalaryCertificate["id"][];
}): Promise<SalaryCertificateAttributes[]> =>
  selectMany({
    tx,
    table: attributesTable,
    schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema,
    where: inArray(attributesTable.salaryCertificateId, salaryCertificateIds),
  });

export const listSalaryCertificateBoxes = ({
  tx,
  salaryCertificateIds,
}: {
  tx: Tx;
  salaryCertificateIds: SalaryCertificate["id"][];
}): Promise<SalaryCertificateBox[]> =>
  selectMany({
    tx,
    table: boxesView,
    schema: ViewsSchema.Payroll.SalaryCertificateBoxesView.SelectSalaryCertificateBoxesView,
    where: inArray(boxesView.salaryCertificateId, salaryCertificateIds),
  });

const { SelectWageTypesSchema } = RecordsSchema.Payroll.WageTypesSchema;

export const SalaryCertificateWageTypeSchema = z.strictObject({
  salaryCertificateId:
    RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema.shape.id,
  box: SelectWageTypesSchema.shape.salaryCertificateBox,
  code: SelectWageTypesSchema.shape.code,
  name: SelectWageTypesSchema.shape.name,
});

export type SalaryCertificateWageType = z.infer<typeof SalaryCertificateWageTypeSchema>;

// The wage types behind the amounts of the salary_certificate_boxes view, for the boxes stating a kind
export const listSalaryCertificateWageTypes = async ({
  tx,
  salaryCertificateIds,
}: {
  tx: Tx;
  salaryCertificateIds: SalaryCertificate["id"][];
}): Promise<SalaryCertificateWageType[]> => {
  const rows = await tx
    .selectDistinct({
      salaryCertificateId: certificatesTable.id,
      box: wageTypesTable.salaryCertificateBox,
      code: wageTypesTable.code,
      name: wageTypesTable.name,
    })
    .from(certificatesTable)
    .innerJoin(employmentsTable, eq(employmentsTable.employeeId, certificatesTable.employeeId))
    .innerJoin(
      payslipsTable,
      and(
        eq(payslipsTable.employmentId, employmentsTable.id),
        eq(certificatesTable.year, sql`extract(year from ${payslipsTable.startOn})`),
      ),
    )
    .innerJoin(linesTable, eq(linesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, linesTable.wageTypeId))
    .where(
      and(
        inArray(certificatesTable.id, salaryCertificateIds),
        inArray(payslipsTable.status, [PayslipStatus.ISSUED, PayslipStatus.PAID]),
        inArray(wageTypesTable.salaryCertificateBox, [...SALARY_CERTIFICATE_KIND_BOXES]),
      ),
    )
    .orderBy(wageTypesTable.code);

  return rows.map((row) => SalaryCertificateWageTypeSchema.parse(row));
};

export const listEmployees = ({
  tx,
  employeeIds,
}: { tx: Tx } & Pick<Payload, "employeeIds">): Promise<Employee[]> =>
  selectMany({
    tx,
    table: employeesTable,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: inArray(employeesTable.id, employeeIds),
  });

export const EmploymentEntryExitSchema = z.strictObject({
  employeeId: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.employeeId,
  entryOn: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
  exitOn: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
});

export type EmploymentEntryExit = z.infer<typeof EmploymentEntryExitSchema>;

// The days employed within the year, from the first entry to the last exit, e.g. an employee leaving
// on 30 April and back on 1 September: 1 January to 31 December, the gap included
export const listEmploymentEntryExits = async ({
  tx,
  year,
  employeeIds,
}: { tx: Tx } & Pick<Payload, "year" | "employeeIds">): Promise<EmploymentEntryExit[]> => {
  const firstDay = firstDayOfYearFromYear(year);
  const lastDay = lastDayOfYearFromYear(year);

  const rows = await tx
    .select({
      employeeId: employmentsTable.employeeId,
      entryOn: min(sql`greatest(${employmentsTable.startOn}, ${firstDay})`).mapWith(
        employmentsTable.startOn,
      ),
      exitOn: max(sql`least(${employmentsTable.endOn}, ${lastDay})`).mapWith(
        employmentsTable.endOn,
      ),
    })
    .from(employmentsTable)
    .where(
      and(
        inArray(employmentsTable.employeeId, employeeIds),
        lte(employmentsTable.startOn, lastDay),
        or(isNull(employmentsTable.endOn), gte(employmentsTable.endOn, firstDay)),
      ),
    )
    .groupBy(employmentsTable.employeeId);

  return rows.map((row) => EmploymentEntryExitSchema.parse(row));
};
