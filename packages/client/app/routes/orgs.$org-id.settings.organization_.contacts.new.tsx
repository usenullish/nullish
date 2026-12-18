import { useOrganization } from "~/context/contexts/organization.context";
import { NewOrganizationContact } from "~/components/settings/organizations/contacts/new/new-organization-contact";
import type { RouteHandle } from "~/kit/router/route-handle";
import { OrganizationPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      OrganizationPath.create({ organizationId }).to({ path: "/settings/organization/contacts" }),
    label: ({ i18n }) => i18n.contacts.action.create,
  },
};

const NewOrganizationContactPage = () => {
  const { id: organizationId } = useOrganization();

  return <NewOrganizationContact organizationId={organizationId} />;
};

// /orgs/:orgId/settings/organization/contacts/new
export default NewOrganizationContactPage;
