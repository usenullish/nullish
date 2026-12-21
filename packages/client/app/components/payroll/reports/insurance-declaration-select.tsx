import { DeclarationInsurance } from "@usenullish/nullish-schema/reports";
import { FilterSelect } from "~/components/core/list-filters";
import {
  DEFAULT_DECLARATION_INSURANCE,
  INSURANCE_DECLARATION_INSURANCE_KEY,
} from "~/context/constants/insurance-declaration.constants";
import { useI18n } from "~/kit/i18n/i18n.context";

export const InsuranceDeclarationSelect = () => {
  const { i18n } = useI18n();

  return (
    <FilterSelect
      name={INSURANCE_DECLARATION_INSURANCE_KEY}
      label={i18n.insurances.label.insurance}
      defaultValue={DEFAULT_DECLARATION_INSURANCE}
      options={Object.values(DeclarationInsurance).map((value) => ({
        value,
        label: i18n.salary_declaration.insurance[value],
      }))}
    />
  );
};
