import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";

type SelectSalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];

const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

export const getSalaryCertificate = async ({
  tx,
  id,
}: { tx: Tx } & Pick<SelectSalaryCertificate, "id">): Promise<SelectSalaryCertificate> => {
  const certificates = await selectMany({
    tx,
    table: certificatesTable,
    schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    where: eq(certificatesTable.id, id),
  });

  assertArrayExactlyOne(certificates);

  const [certificate] = certificates;
  return certificate;
};

export const issueSalaryCertificate = async ({
  tx,
  id,
  version,
}: {
  tx: Tx;
  id: SelectSalaryCertificate["id"];
  version: SelectSalaryCertificate["version"];
}): Promise<SelectSalaryCertificate> => {
  const certificates = await updateMany<
    SelectSalaryCertificate,
    Db["Payroll"]["SalaryCertificates"]
  >({
    tx,
    table: certificatesTable,
    values: { status: SalaryCertificateStatus.ISSUED, version },
    returningSchema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    where: eq(certificatesTable.id, id),
  });

  assertArrayExactlyOne(certificates);

  const [certificate] = certificates;
  return certificate;
};
