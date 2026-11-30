import { useClient } from "~/context/contexts/client.context";
import { ClientDetails } from "~/components/billing/clients/details/client-details";
import { ClientTabs } from "~/components/billing/clients/tabs/client-tabs";
import { BillingPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => BillingPath.create({ organizationId }).to({ path: "/clients" }),
    label: ({ i18n }) => i18n.clients.text.details,
  },
};

// /orgs/:org-id/billing/clients/:id
const OrganizationClientPage = () => {
  const client = useClient();

  return (
    <>
      <ClientTabs />

      <ClientDetails client={client} />
    </>
  );
};

export default OrganizationClientPage;
