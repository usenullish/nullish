import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import {
  SalaryCertificateAttributesSchema,
  SalaryCertificatesSchema,
} from "../../../db/schemas/payroll/salary-certificates";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

export const SelectSalaryCertificatesSchema = createSelectSchema(SalaryCertificatesSchema);

export const InsertSalaryCertificatesSchema = createInsertSchema(SalaryCertificatesSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employeeId: true,
  status: true,
});

export const UpdateSalaryCertificatesSchema = createUpdateSchema(SalaryCertificatesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employeeId: true,
    year: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

// Ziffern 14 and 15 of the Formular 11 have two lines each
const refineSalaryCertificateAttributes = {
  fringeBenefits: z.string().trim().min(1).max(180).nullable(),
  remarks: z.string().trim().min(1).max(180).nullable(),
};

export const SelectSalaryCertificateAttributesSchema = createSelectSchema(
  SalaryCertificateAttributesSchema,
  refineSalaryCertificateAttributes,
);

export const InsertSalaryCertificateAttributesSchema = createInsertSchema(
  SalaryCertificateAttributesSchema,
  refineSalaryCertificateAttributes,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    salaryCertificateId: true,
  })
  .partial({ fringeBenefits: true, remarks: true });

export const UpdateSalaryCertificateAttributesSchema = createUpdateSchema(
  SalaryCertificateAttributesSchema,
  refineSalaryCertificateAttributes,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    salaryCertificateId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
