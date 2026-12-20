import { Link, useLocation } from "react-router";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const EmployeeTabs = () => {
  const { i18n } = useI18n();
  const { id: organizationId } = useOrganization();
  const { id: employeeId } = useEmployee();
  const { pathname } = useLocation();

  const path = PayrollPath.create({ organizationId });

  const tabs = [
    {
      key: "details",
      path: path.toEmployee({ employeeId }),
      label: i18n.employees.text.details,
    },
    {
      key: "bank-relations",
      path: path.toEmployee({ employeeId, path: "/bank-relations" }),
      label: i18n.navigation.bank,
    },
    {
      key: "employments",
      path: path.toEmployee({ employeeId, path: "/employments" }),
      label: i18n.employees.label.employment,
    },
    {
      key: "wages",
      path: path.toEmployee({ employeeId, path: "/wages" }),
      label: i18n.wages.text.tab,
    },
    {
      key: "insurances",
      path: path.toEmployee({ employeeId, path: "/insurances" }),
      label: i18n.insurances.text.tab,
    },
    {
      key: "exemptions",
      path: path.toEmployee({ employeeId, path: "/exemptions" }),
      label: i18n.exemptions.text.tab,
    },
    {
      key: "certificates",
      path: path.toEmployee({ employeeId, path: "/certificates" }),
      label: i18n.salary_certificates.text.tab,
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
            {...testId(`${testIds.employees.tab}-${key}`)}
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
