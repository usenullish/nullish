import type { Route } from "./+types/orgs.$org-id_._wizard.migrations.$id.import";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { MigrationWizard } from "~/components/settings/migrations/wizard/migration-wizard";
import { useOrganization } from "~/context/contexts/organization.context";
import { loadMigrationImportData } from "~/context/loaders/migration-import.loader.server";
import { OrganizationPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadMigrationImportData(args);
};

// /orgs/:orgId/migrations/:id/import
const MigrationPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const migration = loaderData?.migration?.migration;
  const datasets = loaderData?.datasets?.data ?? [];
  const alreadyImportedDatasets = loaderData?.alreadyImportedDatasets?.data ?? [];

  if (isNullish(migration)) {
    return (
      <Navigate
        to={OrganizationPath.create({ organizationId: organization.id }).to({
          path: "/migrations",
        })}
        replace
      />
    );
  }

  return (
    <MigrationWizard
      organizationId={organization.id}
      migration={migration}
      datasets={datasets}
      alreadyImportedDatasets={alreadyImportedDatasets}
    />
  );
};

export default MigrationPage;
