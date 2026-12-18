import type { Route } from "./+types/orgs.$org-id.billing.invoices._index";
import { InvoiceSummariesServer } from "~/context/server/invoice-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { InvoicesTable } from "~/components/billing/invoices/list/invoices-table";
import { InvoicesToolbar } from "~/components/billing/invoices/list/invoices-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await InvoiceSummariesServer.create().listInvoiceSummaries(args);
};

const OrganizationInvoicesPage = ({ loaderData }: Route.ComponentProps) => {
  const invoices = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <InvoicesToolbar />

      <InvoicesTable invoices={invoices} />

      <Pagination count={invoices.length} />
    </div>
  );
};

export default OrganizationInvoicesPage;
