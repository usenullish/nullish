import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.certificates.$year.pdf";
import { OrganizationContactsServer } from "~/context/server/organization-contacts.server";
import { ContactGuard } from "~/components/payroll/employees/guards/contact-guard";
import { PdfSalaryCertificate } from "~/components/payroll/employees/certificates/generate/pdf-salary-certificate";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: "/certificates",
      }),
    label: ({ i18n }) => i18n.salary_certificates.text.print,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await OrganizationContactsServer.create().listAllOrganizationContacts(args);
};

// /orgs/:orgId/payroll/employees/:id/certificates/:year/pdf
const PdfSalaryCertificatePage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const contacts = loaderData?.data ?? [];

  return (
    <ContactGuard contacts={contacts}>
      <PdfSalaryCertificate
        organizationId={organization.id}
        employeeId={employee.id}
        year={Number(params.year)}
        contacts={contacts}
      />
    </ContactGuard>
  );
};

export default PdfSalaryCertificatePage;
