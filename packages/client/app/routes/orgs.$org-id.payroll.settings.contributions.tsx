import type { Route } from "./+types/orgs.$org-id.payroll.settings.contributions";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { OrganizationContribution, StatutoryContribution } from "@usenullish/nullish-schema/db";
import { ContributionRateSummariesTable } from "~/components/settings/payroll/contributions/list/contribution-rate-summaries-table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

const ENDS_FROM_KEY = "endsFrom";

export const loader = async (args: Route.LoaderArgs) => {
  const url = new URL(args.request.url);

  const endsFrom = url.searchParams.get(ENDS_FROM_KEY) ?? `${new Date().getFullYear()}-01-01`;

  url.searchParams.set(ENDS_FROM_KEY, endsFrom);

  const summaries = await ContributionRateSummariesServer.create().listContributionRateSummaries({
    ...args,
    request: new Request(url, args.request),
  });

  return { summaries, endsFrom };
};

const PayrollContributionsPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const summaries = loaderData.summaries?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="contribution"
            label={i18n.contributions.label.contribution}
            options={[
              ...Object.values(StatutoryContribution).map((value) => ({
                value,
                label: i18n.contributions.statutory_contribution[value],
              })),
              ...Object.values(OrganizationContribution).map((value) => ({
                value,
                label: i18n.contributions.organization_contribution[value],
              })),
            ]}
          />
          <FilterDate
            name={ENDS_FROM_KEY}
            label={i18n.contributions.label.applies_from}
            fallback={loaderData.endsFrom}
          />
        </ListFilters>

        <WriteGuard>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button />}>
              <Plus />
              {i18n.core.action.add}
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
              <DropdownMenuItem
                render={
                  <Link
                    to={PayrollPath.create({
                      organizationId: organization.id,
                    }).to({ path: "/settings/contributions/new" })}
                  />
                }
              >
                {i18n.contributions.text.contribution_rate}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={
                  <Link
                    to={PayrollPath.create({
                      organizationId: organization.id,
                    }).to({ path: "/settings/admin-costs/new" })}
                  />
                }
              >
                {i18n.admin_costs.text.admin_costs}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </WriteGuard>
      </div>

      <ContributionRateSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} />
    </div>
  );
};

export default PayrollContributionsPage;
