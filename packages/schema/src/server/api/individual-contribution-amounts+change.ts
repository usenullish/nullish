import {
  CreateIndividualContributionAmountRequestSchema,
  CreateIndividualContributionAmountResponseSchema,
} from "./employments+individual-contribution-amounts";

export const ChangeIndividualContributionAmountRequestSchema =
  CreateIndividualContributionAmountRequestSchema.omit({
    endOn: true,
    contribution: true,
    code: true,
    payer: true,
  });

export const ChangeIndividualContributionAmountResponseSchema =
  CreateIndividualContributionAmountResponseSchema;
