import { convertStringToUlps, isNullish, type Option } from "@usenullish/nullish-common";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useOptionalCurrencies } from "~/context/contexts/currencies.context";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ContributionRateSalaryLimits = ({
  minSalary,
  maxSalary,
}: {
  minSalary: string;
  maxSalary: string;
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();
  const currencies = useOptionalCurrencies();
  const formatAmount = useFormatAmount();

  const currency = currencies?.find(({ code }) => code === accountingSettings?.baseCurrency);

  if (isNullish(currency)) {
    return null;
  }

  const formatSalary = (salary: string): Option<string> => {
    const amount = convertStringToUlps({ amount: salary, decimals: currency.decimals });

    return typeof amount === "bigint" ? formatAmount({ currency, amount }) : undefined;
  };

  const min = formatSalary(minSalary);
  const max = formatSalary(maxSalary);

  if (isNullish(min) && isNullish(max)) {
    return null;
  }

  const text = isNullish(min)
    ? i18n.contributions.text.salary_max
    : isNullish(max)
      ? i18n.contributions.text.salary_min
      : i18n.contributions.text.salary_min_max;

  return (
    <p className="text-xs" {...testId(testIds.contributionRates.salaryLimits)}>
      {replacePlaceholders(text, { "{min}": min ?? "", "{max}": max ?? "" })}
    </p>
  );
};
