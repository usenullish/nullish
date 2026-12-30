import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { NotEmptyStringSchema, SocialInsuranceNumberSchema } from "@usenullish/nullish-common";
import { EmployeesSchema } from "../../../db/schemas/payroll/employees";
import { CivilStatus, LegalSex, ResidenceCategory } from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { AddressSchema } from "../_address";
import { CommunicationSchema } from "../_communication";

// Drizzle does not correctly infer the enum
const refineEmployeesEnums = {
  legalSex: z.enum(LegalSex),
  civilStatus: z.enum(CivilStatus),
  residenceCategory: z.enum(ResidenceCategory).nullable(),
};

export const SelectEmployeesSchema = createSelectSchema(EmployeesSchema, refineEmployeesEnums);

export const FilterEmployeesSchema = z.strictObject({
  search: NotEmptyStringSchema.optional(),
});

const EmployeeNameSchema = z.string().trim().min(1).max(255);

const WithholdingTaxCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .describe("Withholding tax tariff code (QST-Tarifcode), e.g. A0N. Empty when not subject to it.");

const { careOf, address, buildingNumber, postalCode, city, country } = AddressSchema.shape;

const EmployeeFieldsSchema = z.strictObject({
  lastName: EmployeeNameSchema,
  firstName: EmployeeNameSchema,
  socialInsuranceNumber: SocialInsuranceNumberSchema.describe(
    "Swiss social insurance number (AHV), e.g. 756.1234.5678.97",
  ).nullish(),
  withholdingTaxCode: WithholdingTaxCodeSchema.nullish(),
  careOf,
  address,
  buildingNumber,
  postalCode: postalCode.unwrap().unwrap(),
  city: city.unwrap().unwrap(),
  country: country.unwrap().unwrap(),
  ...CommunicationSchema.pick({ email: true, phone: true, language: true }).shape,
});

export const InsertEmployeesSchema = createInsertSchema(EmployeesSchema, {
  ...refineEmployeesEnums,
  residenceCategory: refineEmployeesEnums.residenceCategory.optional(),
})
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    number: true,
  })
  .extend(EmployeeFieldsSchema.shape);

export const UpdateEmployeesSchema = createUpdateSchema(EmployeesSchema, {
  ...refineEmployeesEnums,
  residenceCategory: refineEmployeesEnums.residenceCategory.optional(),
})
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    number: true,
  })
  .extend(EmployeeFieldsSchema.shape)
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
