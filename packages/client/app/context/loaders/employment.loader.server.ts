import { type LoaderFunctionArgs } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { PositionsServer } from "~/context/server/employments+positions.server";
import { WagesServer } from "~/context/server/employments+wages.server";
import { EmploymentContributionsServer } from "~/context/server/employments+contributions.server";
import { ExemptionWaiversServer } from "~/context/server/employments+exemption-waivers.server";
import { StatutorySettingsServer } from "~/context/server/statutory-settings.server";
import { IndividualContributionAmountsServer } from "~/context/server/employments+individual-contribution-amounts.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { insuranceKey, insurancesFromRates } from "~/lib/utils/insurances";

export const loadLatestEmployment = async (args: LoaderFunctionArgs) => {
  const latest = await EmploymentsServer.create().getLatestEmployment(args);

  const [employment] = latest?.data ?? [];

  return employment;
};

export const loadEmploymentPositions = async (args: LoaderFunctionArgs) => {
  const employment = await loadLatestEmployment(args);

  if (isNullish(employment)) {
    return { employment, positions: undefined };
  }

  const positions = await PositionsServer.create().listPositionsByEmploymentId({
    args,
    employmentId: employment.id,
  });

  return { employment, positions };
};

export const loadEmploymentWages = async (args: LoaderFunctionArgs) => {
  const employment = await loadLatestEmployment(args);

  if (isNullish(employment)) {
    return { employment, wages: undefined };
  }

  const wages = await WagesServer.create().listWagesByEmploymentId({
    args,
    employmentId: employment.id,
  });

  return { employment, wages };
};

export const loadEmploymentInsurances = async (args: LoaderFunctionArgs) => {
  const employment = await loadLatestEmployment(args);

  if (isNullish(employment)) {
    return { employment, contributions: undefined, amounts: undefined };
  }

  const [contributions, amounts] = await Promise.all([
    EmploymentContributionsServer.create().listAllByEmploymentId({
      args,
      employmentId: employment.id,
    }),
    IndividualContributionAmountsServer.create().listIndividualContributionAmountsByEmploymentId({
      args,
      employmentId: employment.id,
    }),
  ]);

  return { employment, contributions, amounts };
};

export const loadEmploymentExemptionWaivers = async (args: LoaderFunctionArgs) => {
  const [employment, settings] = await Promise.all([
    loadLatestEmployment(args),
    StatutorySettingsServer.create().listAll(args),
  ]);

  const currentYear = new Date().getUTCFullYear();

  if (isNullish(employment)) {
    return { employment, waivers: undefined, settings, currentYear };
  }

  const waivers = await ExemptionWaiversServer.create().listAllByEmploymentId({
    args,
    employmentId: employment.id,
  });

  return { employment, waivers, settings, currentYear };
};

export const loadAvailableInsurances = async (args: LoaderFunctionArgs) => {
  const [employment, rates] = await Promise.all([
    loadLatestEmployment(args),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  if (isNullish(employment)) {
    return { employment, insurances: [] };
  }

  const contributions = await EmploymentContributionsServer.create().listAllByEmploymentId({
    args,
    employmentId: employment.id,
  });

  const taken = (contributions?.data ?? []).map(insuranceKey);

  const insurances = insurancesFromRates(rates?.data ?? []).filter(
    (insurance) => !taken.includes(insuranceKey(insurance)),
  );

  return { employment, insurances };
};
