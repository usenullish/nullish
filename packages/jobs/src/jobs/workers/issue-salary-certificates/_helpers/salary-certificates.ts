import { assertNonNullish } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray } from "drizzle-orm";

type Payload = Jobs["IssueSalaryCertificates"]["Payload"];
type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];

const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

export const issueSalaryCertificates = async ({
  tx,
  organizationId,
  year,
  salaryCertificateIds,
}: { tx: Tx } & Pick<Payload, "organizationId" | "year" | "salaryCertificateIds">): Promise<
  SalaryCertificate[]
> => {
  const where = and(
    eq(certificatesTable.organizationId, organizationId),
    eq(certificatesTable.year, year),
    inArray(certificatesTable.id, salaryCertificateIds),
    eq(certificatesTable.status, SalaryCertificateStatus.DRAFT),
  );

  assertNonNullish(where);

  return await updateMany({
    tx,
    table: certificatesTable,
    values: { status: SalaryCertificateStatus.ISSUED },
    returningSchema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    where,
  });
};
