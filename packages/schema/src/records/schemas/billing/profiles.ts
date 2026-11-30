import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import { ProfilesSchema } from "../../../db/schemas/billing/profiles";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { InsertClientsSchema } from "./clients";

const ProfileNameSchema = InsertClientsSchema.shape.name;

export const SelectProfilesSchema = createSelectSchema(ProfilesSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  clientId: true,
});
export const InsertProfilesSchema = createInsertSchema(ProfilesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    clientId: true,
  })
  .extend({ name: ProfileNameSchema });
export const UpdateProfilesSchema = createUpdateSchema(ProfilesSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    clientId: true,
  })
  .extend({ name: ProfileNameSchema })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
