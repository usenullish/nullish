import { Navigate } from "react-router";
import { MigrationStep } from "~/components/settings/migrations/wizard/migration-step";
import { MigrationSource } from "~/components/settings/migrations/wizard/migration-source";
import { useOrganization } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

// /orgs/:orgId/migrations/new
const NewMigrationPage = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const canWrite = useCanWrite({ organizationId: organization.id });

  const backTo = OrganizationPath.create({ organizationId: organization.id }).to({
    path: "/migrations",
  });

  if (!canWrite) {
    return <Navigate to={backTo} replace />;
  }

  return (
    <MigrationStep
      title={i18n.migrations.text.new_title}
      closeTo={backTo}
      current="source"
      intro={i18n.migrations.text.source_title}
    >
      <MigrationSource organizationId={organization.id} />
    </MigrationStep>
  );
};

export default NewMigrationPage;
