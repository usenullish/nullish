import type { UseActionStateFn } from "~/context/form/form";
import { EmploymentContributionsService } from "~/lib/services/employments+contributions.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export type Insurance = Pick<
  Api["EmploymentContributions"]["Client"]["EmploymentContribution"],
  "contribution" | "code"
> & { key: string };

export const INSURANCE_PARAM = "insurance";

export const buildUseNewInsuranceAction = ({
  employmentId,
  insurances,
}: ApiWithEmploymentIdArgs & {
  insurances: Insurance[];
}): UseActionStateFn => {
  const useNewInsuranceAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get(INSURANCE_PARAM)?.toString();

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
