import type { Route } from "./+types/orgs.$org-id.payroll.settings.wage-types";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { WageTypeSummariesTable } from "~/components/settings/payroll/wage-types/list/wage-type-summaries-table";
import { WageTypesToolbar } from "~/components/settings/payroll/wage-types/list/wage-types-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await WageTypeSummariesServer.create().listWageTypeSummaries(args);
};

const PayrollWageTypesPage = ({ loaderData }: Route.ComponentProps) => {
  const summaries = loaderData?.data ?? [];

  return (
    <ListPage>
      <WageTypesToolbar />

      <WageTypeSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default PayrollWageTypesPage;
