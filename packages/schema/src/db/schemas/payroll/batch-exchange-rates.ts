import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { batchIdCascadeReference } from "./batches";
import { organizationIdReference } from "../core/organizations";
import { auditFields } from "../_audit";
import { currencyFields } from "../_monetary";
import { organizationPolicies } from "../_policies";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { UniqueConstraint } from "../../constants/constraints";

export const BatchExchangeRatesSchema = PayrollSchema.table(
  "batch_exchange_rates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    batchId: batchIdCascadeReference(),
    ...currencyFields(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex(UniqueConstraint.BATCH_EXCHANGE_RATES_BATCH_CURRENCY_UIDX)
      .on(table.batchId, table.currency),
    pg.check("batch_exchange_rates_exchange_rate_positive", sql`${table.exchangeRate} > 0`),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "batch_exchange_rates",
    }),
  ],
);
