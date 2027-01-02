import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { BatchStatus } from "../../constants/batches";
import { CheckConstraint } from "../../constants/constraints";

export const batchStatus = PayrollSchema.enum("batch_status", BatchStatus);

/**
 * A batch of payslips created together for the same dates, e.g. the payslips of March. It is issued
 * once all its payslips are issued; a payslip forgotten after that goes into another batch of the
 * same dates.
 *
 * In other words: there can be multiple batches per months.
 */
export const BatchesSchema = PayrollSchema.table(
  "batches",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    startOn: date().notNull(),
    endOn: date().notNull(),
    status: batchStatus().notNull().default(BatchStatus.DRAFT),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "batches",
    }),
    pg.index("batches_organization_idx").on(table.organizationId),
    pg.check(
      CheckConstraint.BATCHES_CALENDAR_MONTH,
      sql`${table.startOn} = date_trunc('month', ${table.startOn})::date AND ${table.endOn} = (date_trunc('month', ${table.startOn}) + interval '1 month - 1 day')::date`,
    ),
  ],
);

export const batchIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => BatchesSchema.id, { onDelete: "cascade" })
    .notNull();
