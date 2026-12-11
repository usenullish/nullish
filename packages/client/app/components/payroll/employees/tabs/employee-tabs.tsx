import { Link, useLocation } from "react-router";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmployeeTabs = () => {
  const { i18n } = useI18n();
  const { id: organizationId } = useOrganization();
  const { id: employeeId } = useEmployee();
  const { pathname } = useLocation();

  const path = PayrollPath.create({ organizationId });

  const tabs = [
    {
      key: "details",
      path: path.to({ path: `/employees/${employeeId}` }),
      label: i18n.employees.text.details,
    },
    {
      key: "bank-relations",
      path: path.to({ path: `/employees/${employeeId}/bank-relations` }),
      label: i18n.navigation.bank,
    },
    {
      key: "employments",
      path: path.to({ path: `/employees/${employeeId}/employments` }),
      label: i18n.employees.label.employment,
    },
    {
      key: "wages",
      path: path.to({ path: `/employees/${employeeId}/wages` }),
      label: i18n.wages.text.tab,
    },
    {
      key: "insurances",
      path: path.to({ path: `/employees/${employeeId}/insurances` }),
      label: i18n.insurances.text.tab,
    },
    {
      key: "retirement",
      path: path.to({ path: `/employees/${employeeId}/retirement` }),
      label: i18n.retirement.text.tab,
    },
  ];

  return (
    <Tabs value={pathname}>
      <TabsList variant="line">
        {tabs.map(({ key, path, label }) => (
          <TabsTrigger key={key} value={path} nativeButton={false} render={<Link to={path} />}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
