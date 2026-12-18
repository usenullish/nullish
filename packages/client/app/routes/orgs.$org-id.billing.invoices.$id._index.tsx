import type { Route } from "./+types/orgs.$org-id.billing.invoices.$id._index";
import { LineSummariesServer } from "~/context/server/invoice+line-summaries.server";
import { useInvoice } from "~/context/contexts/invoice.context";
import { Pagination } from "~/components/core/pagination";
import { InvoiceDetails } from "~/components/billing/invoices/details/invoice-details";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { useI18n } from "~/kit/i18n/i18n.context";
import { BillingPath } from "~/navigation";
import { LinesFilters } from "~/components/billing/invoices/details/lines-filters";
import { LinesTable } from "~/components/billing/invoices/details/lines-table";
import { InvoiceAmounts } from "~/components/billing/invoices/details/invoice-amounts";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => BillingPath.create({ organizationId }).to({ path: "/invoices" }),
    label: ({ i18n }) => i18n.invoices.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await LineSummariesServer.create().listLineSummariesByInvoiceId(args);
};

// /orgs/:org-id/invoices/:id
const OrganizationInvoicePage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const invoice = useInvoice();

  const lines = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <InvoiceDetails invoice={invoice} />

      <div className="flex flex-col gap-4">
        <h2 className="text-xs font-medium">{i18n.lines.text.title}</h2>

        <LinesFilters />

        <LinesTable lines={lines} />

        <Pagination count={lines.length} />

        <InvoiceAmounts />
      </div>
    </div>
  );
};

export default OrganizationInvoicePage;
