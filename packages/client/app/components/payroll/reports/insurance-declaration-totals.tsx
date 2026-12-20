import { Fragment } from "react";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Amount } from "~/components/core/amount";
import { insuranceKey } from "~/components/payroll/employees/insurances/_insurances";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const InsuranceDeclarationTotals = ({
  totals,
}: Pick<Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationResponse"], "totals">) => {
  const { i18n } = useI18n();
  const accountingSettings = useAccountingSettings();

  const insurances = [...Map.groupBy(totals, insuranceKey)];

  return (
    <dl
      className="ml-auto grid grid-cols-[auto_auto] gap-x-4 gap-y-1 px-2 text-xs tabular-nums"
      {...testId(testIds.declarations.insuranceTotals)}
    >
      {insurances.map(([key, insuranceTotals]) => (
        <Fragment key={key}>
          {insuranceTotals.map(({ contribution, code, legalSex, base }) => (
            <Fragment key={legalSex}>
              <dt className="text-muted-foreground">
                {`${i18n.salary_declaration.contribution[contribution]}${isNullish(code) ? "" : ` · ${code}`}, ${i18n.contributions.legal_sex[legalSex]}`}
              </dt>
              <dd className="text-right">
                <Amount amount={base} currencyCode={accountingSettings?.baseCurrency} />
              </dd>
            </Fragment>
          ))}

          {insuranceTotals.map(({ legalSex, employeesCount }) => (
            <Fragment key={legalSex}>
              <dt className="text-muted-foreground">
                {i18n.salary_declaration.employees_count[legalSex]}
              </dt>
              <dd className="text-right">{employeesCount}</dd>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </dl>
  );
};
