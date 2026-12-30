import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { isEmptyString, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatCountry } from "~/kit/format/country.hooks";
import { useFormatLanguage } from "~/kit/format/language.hooks";
import { Button } from "~/ui/components/button";
import { useOrganization } from "~/context/contexts/organization.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteEmployee } from "~/components/payroll/employees/delete/delete-employee";
import { PayrollPath } from "~/navigation";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";

export const EmployeeDetails = ({
  employee,
}: {
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const payrollPath = PayrollPath.create({ organizationId: organization.id });

  const formatDate = useFormatDate();
  const formatCountry = useFormatCountry();
  const formatLanguage = useFormatLanguage();

  const address = [
    employee.careOf,
    [employee.address, employee.buildingNumber].filter(nonNullish).join(" "),
    [employee.postalCode, employee.city].filter(nonNullish).join(" "),
    nonNullish(employee.country) ? formatCountry(employee.country) : null,
  ].filter((line): line is string => nonNullish(line) && !isEmptyString(line));

  const civilStatus = i18n.employees.civil_status[employee.civilStatus];

  const rows = [
    { label: i18n.employees.label.legal_sex, value: i18n.employees.legal_sex[employee.legalSex] },
    { label: i18n.employees.label.born_on, value: formatDate(employee.bornOn) },
    { label: i18n.employees.label.nationality, value: formatCountry(employee.nationality) },
    {
      label: i18n.employees.label.residence_category,
      value: nonNullish(employee.residenceCategory)
        ? i18n.employees.residence_category[employee.residenceCategory]
        : null,
    },
    {
      label: i18n.employees.label.civil_status,
      value: nonNullish(employee.civilStatusOn)
        ? `${civilStatus}, ${formatDate(employee.civilStatusOn)}`
        : civilStatus,
    },
    {
      label: i18n.employees.label.social_insurance_number,
      value: employee.socialInsuranceNumber,
    },
    {
      label: i18n.employees.label.withholding_tax,
      value: employee.withholdingTaxCode,
    },
    { label: i18n.organizations.label.address, value: address.length > 0 ? address : null },
    {
      label: i18n.core.label.language,
      value: nonNullish(employee.language) ? formatLanguage(employee.language) : null,
    },
    { label: i18n.core.label.email, value: employee.email },
    { label: i18n.core.label.phone, value: employee.phone },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <EmployeeAvatar employee={employee} className="size-10" />
          <h1 className="text-xs font-medium">
            {employee.firstName} {employee.lastName}
          </h1>
        </div>

        <WriteGuard>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link to={payrollPath.toEmployee({ employeeId: employee.id, path: "/edit" })} />
              }
            >
              {i18n.core.action.edit}
            </Button>

            <Button variant="outline" onClick={() => setDeleteOpen(true)}>
              {i18n.core.action.delete}
            </Button>
          </div>
        </WriteGuard>

        <DeleteEmployee
          employee={employee}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onDeleted={async () => {
            await navigate(payrollPath.to({ path: "/employees" }));
          }}
        />
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
        {rows
          .filter(({ value }) => nonNullish(value))
          .map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>
                {Array.isArray(value) ? value.map((line) => <div key={line}>{line}</div>) : value}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
};
