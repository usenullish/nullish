import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate, Outlet } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { NonNullishEmployeeContext } from "~/context/contexts/employee.context";
import { EmployeesServer } from "~/context/server/employees.server";

export const loader = async (args: Route.LoaderArgs) => {
  return EmployeesServer.create().getEmployee(args);
};

const EmployeePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { employee } = loaderData ?? { employee: undefined };

  if (isNullish(employee)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return (
    <NonNullishEmployeeContext.Provider value={employee}>
      <Outlet />
    </NonNullishEmployeeContext.Provider>
  );
};

export default EmployeePage;
