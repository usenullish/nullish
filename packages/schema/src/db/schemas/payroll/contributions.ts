import { PayrollSchema } from "./_schema";
import { numeric } from "../_common";
import { CONTRIBUTION_RATE_DECIMALS, ContributionPayer } from "../../constants/contributions";

// Needs to be visible to Drizzle therefore the module is exported in index
export const contributionPayer = PayrollSchema.enum("contribution_payer", ContributionPayer);

export const contributionRateFields = () => ({
  payer: contributionPayer().notNull(),
  rate: numeric({ precision: 6, scale: CONTRIBUTION_RATE_DECIMALS }).notNull(),
});
