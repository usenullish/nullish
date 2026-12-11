import type { Api } from "@usenullish/nullish-schema/server";
import { type LoaderFunctionArgs } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { PositionsServer } from "~/context/server/employments+positions.server";
import { WagesServer } from "~/context/server/employments+wages.server";
import { EmploymentContributionsServer } from "~/context/server/employments+contributions.server";
import { ExemptionWaiversServer } from "~/context/server/employments+exemption-waivers.server";
import { StatutoryAgesServer } from "~/context/server/statutory-ages.server";
import { IndividualContributionAmountsServer } from "~/context/server/employments+individual-contribution-amounts.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { ExemptionWaiverType, OrganizationContribution } from "@usenullish/nullish-schema/db";
import type { Insurance } from "~/context/form/new-insurance.form";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

const insuranceKey = ({ contribution, code }: Pick<Insurance, "contribution" | "code">): string =>
  `${contribution}:${code ?? ""}`;

const insurancesFromRates = (rates: ContributionRateSummary[]): Insurance[] =>
  rates
    .flatMap((summary) =>
      summary.type === ContributionRateType.ORGANIZATION
        ? [{ contribution: summary.rate.contribution, code: summary.rate.code }]
        : [],
    )
    .map((insurance) => ({ ...insurance, key: insuranceKey(insurance) }))
    .filter(
      (insurance, index, insurances) =>
        insurances.findIndex(({ key }) => key === insurance.key) === index,
    )
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );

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
  const [employment, rates] = await Promise.all([
    loadLatestEmployment(args),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  const insurances = insurancesFromRates(rates?.data ?? []);

  if (isNullish(employment)) {
    return { employment, insurances, contributions: undefined, amounts: undefined };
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

  return { employment, insurances, contributions, amounts };
};

export const loadEmploymentExemptionWaivers = async (args: LoaderFunctionArgs) => {
  const [employment, ages] = await Promise.all([
    loadLatestEmployment(args),
    StatutoryAgesServer.create().listAll(args),
  ]);

  const currentYear = new Date().getUTCFullYear();

  if (isNullish(employment)) {
    return { employment, waivers: undefined, ages, currentYear };
  }

  const waivers = await ExemptionWaiversServer.create().listAllByEmploymentId({
    args,
    employmentId: employment.id,
  });

  return {
    employment,
    waivers: isNullish(waivers)
      ? waivers
      : {
          ...waivers,
          data: waivers.data.filter(({ type }) => type === ExemptionWaiverType.RETIREE),
        },
    ages,
    currentYear,
  };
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
    ({ key }) => !taken.includes(key),
  );

  return { employment, insurances };
};
