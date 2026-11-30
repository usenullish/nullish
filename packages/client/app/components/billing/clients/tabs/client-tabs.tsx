import { Link, useLocation } from "react-router";
import { useClient } from "~/context/contexts/client.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ClientTabs = () => {
  const { i18n } = useI18n();
  const { id: organizationId } = useOrganization();
  const { id: clientId } = useClient();
  const { pathname } = useLocation();

  const path = BillingPath.create({ organizationId });

  const tabs = [
    {
      key: "details",
      path: path.to({ path: `/clients/${clientId}` }),
      label: i18n.navigation.details,
    },
    {
      key: "contacts",
      path: path.to({ path: `/clients/${clientId}/contacts` }),
      label: i18n.contacts.text.title,
    },
    {
      key: "billing-settings",
      path: path.to({ path: `/clients/${clientId}/billing-settings` }),
      label: i18n.navigation.billing,
    },
  ];

  return (
    <Tabs value={pathname}>
      <TabsList variant="line">
        {tabs.map(({ key, path, label }) => (
          <TabsTrigger
            key={key}
            value={path}
            nativeButton={false}
            render={<Link to={path} />}
            {...testId(`${testIds.clients.tab}-${key}`)}
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
