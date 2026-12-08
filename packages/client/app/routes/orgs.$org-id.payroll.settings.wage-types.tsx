import type { Route } from "./+types/orgs.$org-id.payroll.settings.wage-types";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { WageTypeKind } from "@usenullish/nullish-schema/db";
import { WageTypeSummariesTable } from "~/components/settings/payroll/wage-types/list/wage-type-summaries-table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const loader = async (args: Route.LoaderArgs) => {
  return await WageTypeSummariesServer.create().listWageTypeSummaries(args);
};

const PayrollWageTypesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const summaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterText name="search" label={i18n.core.label.search} />
          <FilterSelect
            name="kind"
            label={i18n.wage_types.label.kind}
            options={Object.values(WageTypeKind).map((value) => ({
              value,
              label: i18n.wage_types.kind[value],
            }))}
          />
        </ListFilters>

        <WriteGuard>
          <Button
            nativeButton={false}
            render={
              <Link
                to={PayrollPath.create({
                  organizationId: organization.id,
                }).to({ path: "/settings/wage-types/new" })}
              />
            }
          >
            <Plus />
            {i18n.wage_types.action.create}
          </Button>
        </WriteGuard>
      </div>

      <WageTypeSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} />
    </div>
  );
};

export default PayrollWageTypesPage;
