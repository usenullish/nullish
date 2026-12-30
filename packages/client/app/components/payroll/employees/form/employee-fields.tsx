import { useId, useState } from "react";
import {
  isNullish,
  type Nullable,
  SOCIAL_INSURANCE_NUMBER_REGEX,
  toLocalDateString,
} from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { CivilStatus, LegalSex, ResidenceCategory } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel, FieldLegend, FieldSet } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { CountryCombobox } from "~/components/core/country-combobox";
import { LanguageCombobox } from "~/components/core/language-combobox";
import { EMAIL_PLACEHOLDER, PHONE_PLACEHOLDER } from "~/components/core/communication-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const SWITZERLAND = "CH";

const CIVIL_STATUSES_WITHOUT_DATE: readonly CivilStatus[] = [
  CivilStatus.SINGLE,
  CivilStatus.UNKNOWN,
];

const Required = () => <span aria-hidden="true">*</span>;

export const EmployeeFields = ({
  employee,
}: {
  employee?: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  const [nationality, setNationality] = useState<Nullable<string>>(
    employee?.nationality ?? SWITZERLAND,
  );
  const [country, setCountry] = useState<Nullable<string>>(employee?.country ?? SWITZERLAND);

  const swissLivingInSwitzerland = nationality === SWITZERLAND && country === SWITZERLAND;
  const [civilStatus, setCivilStatus] = useState<CivilStatus>(
    employee?.civilStatus ?? CivilStatus.SINGLE,
  );

  const legalSexes = Object.values(LegalSex).map((value) => ({
    value,
    label: i18n.employees.legal_sex[value],
  }));

  const civilStatuses = Object.values(CivilStatus).map((value) => ({
    value,
    label: i18n.employees.civil_status[value],
  }));

  const residenceCategories = Object.values(ResidenceCategory).map((value) => ({
    value,
    label: i18n.employees.residence_category[value],
  }));

  return (
    <>
      <FieldSet>
        <FieldLegend>{i18n.employees.label.person}</FieldLegend>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("firstName")}>
              {i18n.contacts.label.first_name} <Required />
            </FieldLabel>
            <Input
              id={fieldId("firstName")}
              name="firstName"
              autoFocus
              defaultValue={employee?.firstName}
              autoComplete="off"
              required
              {...testId(testIds.employees.firstName)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("lastName")}>
              {i18n.contacts.label.last_name} <Required />
            </FieldLabel>
            <Input
              id={fieldId("lastName")}
              name="lastName"
              defaultValue={employee?.lastName}
              autoComplete="off"
              required
              {...testId(testIds.employees.lastName)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("legalSex")}>
              {i18n.employees.label.legal_sex} <Required />
            </FieldLabel>
            <Select items={legalSexes} name="legalSex" defaultValue={employee?.legalSex} required>
              <SelectTrigger
                id={fieldId("legalSex")}
                className="w-full"
                {...testId(testIds.employees.legalSex)}
              >
                <SelectValue placeholder={i18n.employees.label.select_legal_sex} />
              </SelectTrigger>
              <SelectContent>
                {legalSexes.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    {...testId(`${testIds.employees.legalSex}-${value}`)}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("bornOn")}>
              {i18n.employees.label.born_on} <Required />
            </FieldLabel>
            <Input
              id={fieldId("bornOn")}
              name="bornOn"
              defaultValue={isNullish(employee) ? undefined : toLocalDateString(employee.bornOn)}
              type="date"
              required
              {...testId(testIds.employees.bornOn)}
            />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor={fieldId("socialInsuranceNumber")}>
            {i18n.employees.label.social_insurance_number}
          </FieldLabel>
          <Input
            id={fieldId("socialInsuranceNumber")}
            name="socialInsuranceNumber"
            pattern={SOCIAL_INSURANCE_NUMBER_REGEX.source}
            defaultValue={employee?.socialInsuranceNumber ?? undefined}
            placeholder="756.1234.5678.97"
            autoComplete="off"
            {...testId(testIds.employees.socialInsuranceNumber)}
          />
        </Field>
      </FieldSet>

      <FieldSet className="mt-4">
        <FieldLegend>{i18n.employees.label.nationality_and_civil_status}</FieldLegend>

        <Field {...testId(testIds.employees.nationality)}>
          <FieldLabel htmlFor={fieldId("nationality")}>
            {i18n.employees.label.nationality} <Required />
          </FieldLabel>
          <CountryCombobox
            id={fieldId("nationality")}
            name="nationality"
            defaultValue={employee?.nationality ?? SWITZERLAND}
            onValueChange={setNationality}
          />
        </Field>

        {nationality !== SWITZERLAND && (
          <Field>
            <FieldLabel htmlFor={fieldId("residenceCategory")}>
              {i18n.employees.label.residence_category} <Required />
            </FieldLabel>
            <Select
              items={residenceCategories}
              name="residenceCategory"
              defaultValue={employee?.residenceCategory ?? undefined}
              required
            >
              <SelectTrigger
                id={fieldId("residenceCategory")}
                className="w-full"
                {...testId(testIds.employees.residenceCategory)}
              >
                <SelectValue placeholder={i18n.employees.label.select_residence_category} />
              </SelectTrigger>
              <SelectContent>
                {residenceCategories.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    {...testId(`${testIds.employees.residenceCategory}-${value}`)}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("civilStatus")}>
              {i18n.employees.label.civil_status} <Required />
            </FieldLabel>
            <Select
              items={civilStatuses}
              name="civilStatus"
              value={civilStatus}
              onValueChange={(value) => setCivilStatus(value as CivilStatus)}
              required
            >
              <SelectTrigger id={fieldId("civilStatus")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {civilStatuses.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {!CIVIL_STATUSES_WITHOUT_DATE.includes(civilStatus) && (
            <Field>
              <FieldLabel htmlFor={fieldId("civilStatusOn")}>
                {i18n.employees.label.civil_status_on} <Required />
              </FieldLabel>
              <Input
                id={fieldId("civilStatusOn")}
                name="civilStatusOn"
                defaultValue={
                  isNullish(employee?.civilStatusOn)
                    ? undefined
                    : toLocalDateString(employee.civilStatusOn)
                }
                type="date"
                required
              />
            </Field>
          )}
        </div>
      </FieldSet>

      <FieldSet className="mt-4">
        <FieldLegend>{i18n.organizations.label.address}</FieldLegend>

        <Field>
          <FieldLabel htmlFor={fieldId("careOf")}>{i18n.organizations.label.care_of}</FieldLabel>
          <Input
            id={fieldId("careOf")}
            name="careOf"
            defaultValue={employee?.careOf ?? undefined}
          />
        </Field>

        <div className="grid grid-cols-[2fr_1fr] gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("address")}>{i18n.organizations.label.street}</FieldLabel>
            <Input
              id={fieldId("address")}
              name="address"
              defaultValue={employee?.address ?? undefined}
              autoComplete="street-address"
              {...testId(testIds.employees.address)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("buildingNumber")}>
              {i18n.organizations.label.building_number}
            </FieldLabel>
            <Input
              id={fieldId("buildingNumber")}
              name="buildingNumber"
              defaultValue={employee?.buildingNumber ?? undefined}
            />
          </Field>
        </div>

        <div className="grid grid-cols-[1fr_2fr] gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("postalCode")}>
              {i18n.organizations.label.postal_code} <Required />
            </FieldLabel>
            <Input
              id={fieldId("postalCode")}
              name="postalCode"
              autoComplete="postal-code"
              defaultValue={employee?.postalCode}
              required
              {...testId(testIds.employees.postalCode)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("city")}>
              {i18n.organizations.label.city} <Required />
            </FieldLabel>
            <Input
              id={fieldId("city")}
              name="city"
              defaultValue={employee?.city}
              autoComplete="address-level2"
              required
              {...testId(testIds.employees.city)}
            />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor={fieldId("country")}>
            {i18n.organizations.label.country} <Required />
          </FieldLabel>
          <CountryCombobox
            id={fieldId("country")}
            name="country"
            defaultValue={employee?.country ?? SWITZERLAND}
            onValueChange={setCountry}
          />
        </Field>
      </FieldSet>

      <FieldSet className="mt-4">
        <FieldLegend>{i18n.organizations.label.communication}</FieldLegend>

        <Field>
          <FieldLabel htmlFor={fieldId("language")}>{i18n.core.label.language}</FieldLabel>
          <LanguageCombobox
            id={fieldId("language")}
            name="language"
            defaultValue={employee?.language ?? null}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("email")}>{i18n.core.label.email}</FieldLabel>
            <Input
              id={fieldId("email")}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={employee?.email ?? undefined}
              placeholder={EMAIL_PLACEHOLDER}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("phone")}>{i18n.core.label.phone}</FieldLabel>
            <Input
              id={fieldId("phone")}
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={employee?.phone ?? undefined}
              placeholder={PHONE_PLACEHOLDER}
            />
          </Field>
        </div>
      </FieldSet>

      {!swissLivingInSwitzerland && (
        <FieldSet className="mt-4">
          <FieldLegend>{i18n.employees.label.withholding_tax}</FieldLegend>

          <Field>
            <FieldLabel htmlFor={fieldId("withholdingTaxCode")}>
              {i18n.employees.label.withholding_tax_code}
            </FieldLabel>
            <Input
              id={fieldId("withholdingTaxCode")}
              name="withholdingTaxCode"
              defaultValue={employee?.withholdingTaxCode ?? undefined}
              placeholder={i18n.employees.label.withholding_tax_code_placeholder}
              autoComplete="off"
            />
          </Field>
        </FieldSet>
      )}
    </>
  );
};
