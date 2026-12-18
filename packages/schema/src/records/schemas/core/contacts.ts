import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import { NotEmptyStringSchema } from "@usenullish/nullish-common";
import * as z from "zod";
import { ContactType } from "../../../db";
import { OrganizationContactsSchema } from "../../../db/schemas/core/contacts";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { CommunicationSchema } from "../_communication";

// Drizzle does not correctly infer the enum
const refineContactsEnums = {
  type: z.enum(ContactType),
};

const refineContacts = {
  ...refineContactsEnums,
  lastName: NotEmptyStringSchema,
};

const ContactCommunicationSchema = CommunicationSchema.omit({ website: true });

export const SelectOrganizationContactsSchema = createSelectSchema(
  OrganizationContactsSchema,
  refineContactsEnums,
);
export const InsertOrganizationContactsSchema = createInsertSchema(
  OrganizationContactsSchema,
  refineContacts,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
  })
  .extend(ContactCommunicationSchema.shape);
export const UpdateOrganizationContactsSchema = createUpdateSchema(
  OrganizationContactsSchema,
  refineContacts,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
  })
  .extend(ContactCommunicationSchema.shape)
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const FilterOrganizationContactsSchema = z.strictObject({
  type: refineContactsEnums.type.optional(),
  search: NotEmptyStringSchema.optional(),
});
