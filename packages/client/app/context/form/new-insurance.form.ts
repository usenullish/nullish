import type { UseActionStateFn } from "~/context/form/form";
import { IndividualContribution } from "@usenullish/nullish-schema/db";
import { EmploymentContributionsService } from "~/lib/services/employments+contributions.services";
import { buildUseNewIndividualContributionAmountAction } from "~/context/form/new-individual-contribution-amount.form";
import { type Contract, contractKey } from "~/context/form/employment-contributions.form";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export const PENSION_INSURANCE = IndividualContribution.OCCUPATIONAL_PENSION;

export const buildUseNewInsuranceAction = ({
  employmentId,
  contracts,
}: ApiWithEmploymentIdArgs & {
  contracts: Contract[];
}): UseActionStateFn => {
  const newAmountAction = buildUseNewIndividualContributionAmountAction({ employmentId });

  const useNewInsuranceAction: UseActionStateFn = async (prevState, formData) => {
    const insurance = formData.get("insurance")?.toString();

    if (insurance === PENSION_INSURANCE) {
      return await newAmountAction(prevState, formData);
    }

    const contract = contracts.find((contract) => contractKey(contract) === insurance);

    if (contract === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    const result = await EmploymentContributionsService.create().create({
      employmentId,
      values: { contribution: contract.contribution, code: contract.code },
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewInsuranceAction;
};
