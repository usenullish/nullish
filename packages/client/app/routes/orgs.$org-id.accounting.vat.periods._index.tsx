import type { Route } from "./+types/orgs.$org-id.accounting.vat.periods._index";
import { VatPeriodsServer } from "~/context/server/vat+periods.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { VatPeriodsTable } from "~/components/settings/vat/periods/list/vat-periods-table";
import { VatPeriodsToolbar } from "~/components/settings/vat/periods/list/vat-periods-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await VatPeriodsServer.create().listVatPeriods(args);
};

const OrganizationVatPeriodsPage = ({ loaderData }: Route.ComponentProps) => {
  const periods = loaderData?.data ?? [];

  return (
    <ListPage>
      <VatPeriodsToolbar />

      <VatPeriodsTable periods={periods} />

      <Pagination count={periods.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default OrganizationVatPeriodsPage;
