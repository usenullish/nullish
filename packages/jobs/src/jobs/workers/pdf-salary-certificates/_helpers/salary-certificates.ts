import {
  assertArrayExactlyOne,
  firstDayOfYearFromYear,
  lastDayOfYearFromYear,
} from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema, DbView } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import { and, eq, gte, inArray, isNull, lte, max, min, or, sql } from "drizzle-orm";
import * as z from "zod";

type Payload = Jobs["PdfSalaryCertificates"]["Payload"];
type Contact = Records["Core"]["OrganizationContacts"]["Select"];
type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];
type SalaryCertificateAttributes = Records["Payroll"]["SalaryCertificateAttributes"]["Select"];
type SalaryCertificateBox = Views["Payroll"]["SalaryCertificateBoxes"]["Select"];

const contactsTable = DbSchema.Core.Contacts.OrganizationContactsSchema;
const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;
const boxesView = DbView.Payroll.SalaryCertificateBoxes.SalaryCertificateBoxesView;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;

export const getContact = async ({
  tx,
  organizationId,
  contactId,
}: { tx: Tx } & Pick<Payload, "organizationId" | "contactId">): Promise<Contact> => {
  const contacts = await selectMany({
    tx,
    table: contactsTable,
    schema: RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    where: and(eq(contactsTable.organizationId, organizationId), eq(contactsTable.id, contactId)),
  });

  assertArrayExactlyOne(contacts, `The contact (ID ${contactId}) was not found.`);

  const [contact] = contacts;
  return contact;
};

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
