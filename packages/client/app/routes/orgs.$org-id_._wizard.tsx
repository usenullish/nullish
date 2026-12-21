import type { Route } from "./+types/orgs.$org-id_._wizard";
import { Navigate, Outlet } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { UnscopedPath } from "~/navigation";

const WizardRouteLayout = ({ params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <Outlet />
    </NonNullishOrganizationContext.Provider>
  );
};

export default WizardRouteLayout;
