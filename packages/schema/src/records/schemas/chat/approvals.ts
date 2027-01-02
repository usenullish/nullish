import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { ApprovalsSchema } from "../../../db/schemas/chat/approvals";
import { ApprovalStatus } from "../../../db/constants/chat";

const refineApprovalsEnums = {
  status: z.enum(ApprovalStatus),
};

export const SelectApprovalsSchema = createSelectSchema(ApprovalsSchema, refineApprovalsEnums);
