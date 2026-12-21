import { PayrollSchema } from "./_schema";
import { numeric } from "../_common";
import {
  CONTRIBUTION_RATE_DECIMALS,
  ContributionAdminPayer,
  ContributionPayer,
} from "../../constants/contributions";

// Needs to be visible to Drizzle therefore the module is exported in index
export const contributionPayer = PayrollSchema.enum("contribution_payer", ContributionPayer);

export const contributionAdminPayer = PayrollSchema.enum(
  "contribution_admin_payer",
  ContributionAdminPayer,
);

export const contributionPayerFields = () => ({
  payer: contributionPayer().notNull(),
});

export const contributionAdminPayerFields = () => ({
  payer: contributionAdminPayer().notNull(),
});

export const contributionRateFields = () => ({
  rate: numeric({ precision: 6, scale: CONTRIBUTION_RATE_DECIMALS }).notNull(),
});
