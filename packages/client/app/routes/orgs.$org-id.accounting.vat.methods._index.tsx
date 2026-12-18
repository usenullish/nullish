import type { Route } from "./+types/orgs.$org-id.accounting.vat.methods._index";
import { VatMethodSummariesServer } from "~/context/server/vat-method-summaries.server";
import { VatMethodsTable } from "~/components/settings/vat/methods/list/vat-methods-table";
import { Pagination } from "~/components/core/pagination";
import { VatMethodsToolbar } from "~/components/settings/vat/methods/list/vat-methods-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  const vatMethodSummaries = await VatMethodSummariesServer.create().listVatMethodSummaries(args);

  return { vatMethodSummaries };
};

const OrganizationVatMethodsPage = ({ loaderData }: Route.ComponentProps) => {
  const vatMethodSummaries = loaderData.vatMethodSummaries?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <VatMethodsToolbar />

      <VatMethodsTable vatMethodSummaries={vatMethodSummaries} />

      <Pagination count={vatMethodSummaries.length} />
    </div>
  );
};

export default OrganizationVatMethodsPage;
