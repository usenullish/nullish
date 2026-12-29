import type { Route } from "./+types/orgs.$org-id.accounting.vat.methods._index";
import { VatMethodSummariesServer } from "~/context/server/vat-method-summaries.server";
import { VatMethodsTable } from "~/components/settings/vat/methods/list/vat-methods-table";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { VatMethodsToolbar } from "~/components/settings/vat/methods/list/vat-methods-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  const vatMethodSummaries = await VatMethodSummariesServer.create().listVatMethodSummaries(args);

  return { vatMethodSummaries };
};

const OrganizationVatMethodsPage = ({ loaderData }: Route.ComponentProps) => {
  const vatMethodSummaries = loaderData.vatMethodSummaries?.data ?? [];

  return (
    <ListPage>
      <VatMethodsToolbar />

      <VatMethodsTable vatMethodSummaries={vatMethodSummaries} />

      <Pagination
        count={vatMethodSummaries.length}
        total={loaderData.vatMethodSummaries?.pagination?.total}
      />
    </ListPage>
  );
};

export default OrganizationVatMethodsPage;
