import { selectMany, type Tx } from "@usenullish/nullish-db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { assertArrayExactlyOne } from "@usenullish/nullish-common";

type SelectAccountingSettings = Records["Core"]["AccountingSettings"]["Select"];

const accountingSettingsTable = DbSchema.Core.Accounting.AccountingSettingsSchema;

export const getBaseCurrency = async ({
  tx,
  organizationId,
}: { tx: Tx } & Pick<SelectAccountingSettings, "organizationId">): Promise<
  SelectAccountingSettings["baseCurrency"]
> => {
  const settings = await selectMany({
    tx,
    table: accountingSettingsTable,
    schema: RecordsSchema.Core.AccountingSchema.SelectAccountingSettingsSchema.pick({
      baseCurrency: true,
    }),
    selection: { baseCurrency: accountingSettingsTable.baseCurrency },
    where: eq(accountingSettingsTable.organizationId, organizationId),
  });

  assertArrayExactlyOne(settings);

  const [{ baseCurrency }] = settings;
  return baseCurrency;
};
