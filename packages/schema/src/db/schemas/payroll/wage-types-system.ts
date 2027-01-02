import { PayrollSchema } from "./_schema";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { organizationPolicies } from "../_policies";
import { wageTypeIdReference } from "./wage-types";
import { SystemWageTypePurpose } from "../../constants/wage-types-system";
import { UniqueConstraint } from "../../constants/constraints";

export const systemWageTypePurpose = PayrollSchema.enum(
  "system_wage_type_purpose",
  SystemWageTypePurpose,
);

export const SystemWageTypesSchema = PayrollSchema.table(
  "system_wage_types",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    wageTypeId: wageTypeIdReference(),
    purpose: systemWageTypePurpose().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex(UniqueConstraint.SYSTEM_WAGE_TYPES_ORG_PURPOSE_UIDX)
      .on(table.organizationId, table.purpose),
    pg
      .uniqueIndex(UniqueConstraint.SYSTEM_WAGE_TYPES_ORG_WAGE_TYPE_UIDX)
      .on(table.organizationId, table.wageTypeId),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "system_wage_types",
    }),
  ],
);
