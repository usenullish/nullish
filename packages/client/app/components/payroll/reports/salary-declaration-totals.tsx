import type { Api } from "@usenullish/nullish-schema/server";
import { Amount } from "~/components/core/amount";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const SalaryDeclarationTotals = ({
  totals: { socialSecurity, unemploymentInsurance, unemploymentInsuranceAboveMax, familyAllowance },
}: Pick<Api["SalaryDeclaration"]["Client"]["GetSalaryDeclarationResponse"], "totals">) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();

  const currency = accountingSettings?.baseCurrency;

  return (
    <dl className="ml-auto grid grid-cols-[auto_auto] gap-x-4 gap-y-1 px-2 text-xs tabular-nums">
      <dt className="text-muted-foreground">{i18n.salary_declaration.label.social_security}</dt>
      <dd className="text-right" {...testId(testIds.declarations.socialSecurity)}>
        <Amount amount={socialSecurity} currencyCode={currency} />
      </dd>

      <dt className="text-muted-foreground">
        {i18n.salary_declaration.label.unemployment_insurance}
      </dt>
      <dd className="text-right" {...testId(testIds.declarations.unemploymentInsurance)}>
        <Amount amount={unemploymentInsurance} currencyCode={currency} />
      </dd>

      <dt className="text-muted-foreground">
        {i18n.salary_declaration.label.unemployment_insurance_above_max}
      </dt>
      <dd className="text-right" {...testId(testIds.declarations.unemploymentInsuranceAboveMax)}>
        <Amount amount={unemploymentInsuranceAboveMax} currencyCode={currency} />
      </dd>

      <dt className="text-muted-foreground">{i18n.salary_declaration.label.family_allowance}</dt>
      <dd className="text-right" {...testId(testIds.declarations.familyAllowance)}>
        <Amount amount={familyAllowance} currencyCode={currency} />
      </dd>
    </dl>
  );
};
