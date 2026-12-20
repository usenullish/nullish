import type { ReactNode } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { AddPayrollContact } from "~/components/payroll/employees/certificates/add-payroll-contact";

export const ContactGuard = ({
  contacts,
  children,
}: {
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
  children: ReactNode;
}) => {
  const { i18n } = useI18n();

  if (contacts.length !== 0) {
    return children;
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-xs text-muted-foreground">{i18n.salary_certificates.text.no_contact}</p>

      <AddPayrollContact />
    </div>
  );
};
