import { Link } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import { type Contract, contractKey } from "~/context/form/employment-contributions.form";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

// TODO: review
export const contractsOf = (rates: ContributionRateSummary[]): Contract[] =>
  rates
    .flatMap((summary) =>
      summary.type === ContributionRateType.ORGANIZATION
        ? [{ contribution: summary.rate.contribution, code: summary.rate.code }]
        : [],
    )
    .filter(
      (contract, index, contracts) =>
        contracts.findIndex((other) => contractKey(other) === contractKey(contract)) === index,
    )
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );

export const useContractName = (): ((contract: Contract) => string) => {
  const { i18n } = useI18n();

  return ({ contribution, code }) =>
    `${i18n.contributions.organization_contribution[contribution]}${isNullish(code) ? "" : ` · ${code}`}`;
};

export const NoContracts = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const [beforeLink, afterLink] = i18n.insurances.text.no_contracts.split("{link}");

  return (
    <p className="text-xs text-muted-foreground">
      {beforeLink}
      <Link
        to={PayrollPath.create({ organizationId: organization.id }).toSettings({
          path: "/contributions",
        })}
        className="underline underline-offset-4 hover:text-foreground"
      >
        {i18n.insurances.text.no_contracts_link}
      </Link>
      {afterLink}
    </p>
  );
};
