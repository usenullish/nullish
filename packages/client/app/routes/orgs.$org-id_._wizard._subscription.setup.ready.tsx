import { WizardLayout } from "~/components/layout/wizard-layout";
import { NewOrganizationReady } from "~/components/settings/organizations/new/new-organization-ready";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";

// /orgs/:orgId/setup/ready
const SetupReadyPage = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <WizardLayout title={i18n.organizations.text.new} closeTo={`/orgs/${organization.id}`}>
      <NewOrganizationReady result={organization} />
    </WizardLayout>
  );
};

export default SetupReadyPage;
