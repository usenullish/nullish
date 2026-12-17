import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.certificates.$attributes-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { SalaryCertificateAttributesEdit } from "~/components/payroll/employees/certificates/salary-certificate-attributes-edit";
import { EmployeeSalaryCertificatesServer } from "~/context/server/employees+salary-certificates.server";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: "/certificates",
      }),
    label: ({ i18n }) => i18n.salary_certificates.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeeSalaryCertificatesServer.create().getSalaryCertificateAttributes(args);
};

// /orgs/:orgId/payroll/employees/:id/certificates/:attributesId/edit
const SalaryCertificateAttributesEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const certificatesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/certificates",
  });

  const attributes = loaderData?.attributes;

  if (isNullish(attributes)) {
    return <Navigate to={certificatesPath} replace />;
  }

  return (
    <SalaryCertificateAttributesEdit
      attributes={attributes}
      redirectTo={{ to: certificatesPath }}
    />
  );
};

export default SalaryCertificateAttributesEditPage;
