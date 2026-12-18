import type { Route } from "./+types/orgs.$org-id.settings.organization_.contacts.$id";
import { useOrganization } from "~/context/contexts/organization.context";
import { OrganizationContactsServer } from "~/context/server/organization-contacts.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { OrganizationContactEdit } from "~/components/settings/organizations/contacts/edit/organization-contact-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { OrganizationPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      OrganizationPath.create({ organizationId }).to({ path: "/settings/organization/contacts" }),
    label: ({ i18n }) => i18n.contacts.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return OrganizationContactsServer.create().getOrganizationContact(args);
};

const OrganizationContactPage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { contact } = loaderData ?? { contact: undefined };

  if (isNullish(contact)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <OrganizationContactEdit organizationId={organizationId} contact={contact} />;
};

// /orgs/:orgId/settings/organization/contacts/:id
export default OrganizationContactPage;
