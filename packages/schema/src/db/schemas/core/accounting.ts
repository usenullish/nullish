import { CoreSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import { currencyCodeReference } from "./currencies";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { organizationPolicies } from "../_policies";
import { UniqueConstraint } from "../../constants/constraints";

export const AccountingSettingsSchema = CoreSchema.table(
  "accounting_settings",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    baseCurrency: currencyCodeReference().default("CHF"),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex(UniqueConstraint.ACCOUNTING_SETTINGS_ORG_UIDX).on(table.organizationId),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "accounting_settings",
    }),
  ],
);
