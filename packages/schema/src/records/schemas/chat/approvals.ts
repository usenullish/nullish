import { createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { ApprovalsSchema } from "../../../db/schemas/chat/approvals";
import { ApprovalStatus } from "../../../db/constants/chat";
import { UPDATE_REQUIRED_FIELDS } from "../../../primitives";

const refineApprovalsEnums = {
  status: z.enum(ApprovalStatus),
};

export const SelectApprovalsSchema = createSelectSchema(ApprovalsSchema, refineApprovalsEnums);
export const UpdateApprovalsSchema = createUpdateSchema(ApprovalsSchema, refineApprovalsEnums)
  .pick({ status: true, version: true })
  .required(UPDATE_REQUIRED_FIELDS);
