import type { UseActionStateFn } from "~/context/form/form";
import { IndividualContribution } from "@usenullish/nullish-schema/db";
import { EmploymentContributionsService } from "~/lib/services/employments+contributions.services";
import { buildUseNewIndividualContributionAmountAction } from "~/context/form/new-individual-contribution-amount.form";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export type Insurance = Pick<
  Api["EmploymentContributions"]["Client"]["EmploymentContribution"],
  "contribution" | "code"
> & { key: string };

export const PENSION_INSURANCE = IndividualContribution.OCCUPATIONAL_PENSION;

export const INSURANCE_PARAM = "insurance";

export const buildUseNewInsuranceAction = ({
  employmentId,
  insurances,
}: ApiWithEmploymentIdArgs & {
  insurances: Insurance[];
}): UseActionStateFn => {
  const newAmountAction = buildUseNewIndividualContributionAmountAction({ employmentId });

  const useNewInsuranceAction: UseActionStateFn = async (prevState, formData) => {
    const selected = formData.get(INSURANCE_PARAM)?.toString();

    if (selected === PENSION_INSURANCE) {
      return await newAmountAction(prevState, formData);
    }

    const insurance = insurances.find(({ key }) => key === selected);

    if (insurance === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    const result = await EmploymentContributionsService.create().create({
      employmentId,
      values: { contribution: insurance.contribution, code: insurance.code },
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewInsuranceAction;
};
