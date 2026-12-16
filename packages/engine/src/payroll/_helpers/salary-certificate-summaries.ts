import { selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { eq, inArray } from "drizzle-orm";

type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];
type SalaryCertificateSummary = Composites["SalaryCertificateSummaries"]["Select"];

const certificatesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
const attributesTable = DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;

export const listSalaryCertificates = async ({
  tx,
  employeeId,
  ...queryArgs
}: {
  tx: Tx;
  employeeId: SalaryCertificate["employeeId"];
} & Required<SelectManyFilterArgs>): Promise<SalaryCertificate[]> =>
  await selectMany({
    tx,
    table: certificatesTable,
    schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
    where: eq(certificatesTable.employeeId, employeeId),
    ...queryArgs,
  });

export const loadSalaryCertificateSummaries = async ({
  tx,
  certificates,
}: {
  tx: Tx;
  certificates: [SalaryCertificate, ...SalaryCertificate[]];
}): Promise<SalaryCertificateSummary[]> => {
  const attributes = await selectMany({
    tx,
    table: attributesTable,
    schema: RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema,
    where: inArray(
      attributesTable.salaryCertificateId,
      certificates.map(({ id }) => id),
    ),
  });

  return certificates.map((certificate) =>
    CompositesSchema.SalaryCertificateSummariesSchema.SelectSalaryCertificateSummariesSchema.parse({
      certificate,
      attributes:
        attributes.find(({ salaryCertificateId }) => salaryCertificateId === certificate.id) ??
        null,
    }),
  );
};
