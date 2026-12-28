import { Link } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pencil, Plus } from "lucide-react";
import { useOptionalCurrencies } from "~/context/contexts/currencies.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { Button } from "~/ui/components/button";
import { TableCell } from "~/ui/components/table";
import { useInsurancePensionPath } from "~/components/payroll/insurances/_insurance-pension-path.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type IndividualContributionAmount =
  Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];

export const PensionCell = ({
  summary,
  focus,
}: {
  summary: InsuranceSummary;
  focus: { id: string; tabIndex: number; onFocus: () => void };
}) => {
  const { i18n } = useI18n();
  const currencies = useOptionalCurrencies();
  const formatAmount = useFormatAmount();
  const pensionPath = useInsurancePensionPath();

  const formatAmountPerPeriod = ({
    amount,
    currency: code,
    periodicity,
  }: IndividualContributionAmount) => {
    const currency = currencies?.find((currency) => currency.code === code);

    if (isNullish(currency)) {
      return null;
    }

    return replacePlaceholders(i18n.insurances.per_periodicity[periodicity], {
      "{amount}": formatAmount({ currency, amount }) ?? "",
    });
  };

  return (
    <TableCell className="border-l text-right tabular-nums">
      {summary.amounts.length === 0 ? (
        <Button
          variant="ghost"
          size="xs"
          nativeButton={false}
          {...focus}
          render={<Link to={pensionPath(summary)} />}
          {...testId(testIds.insurances.pension)}
        >
          <Plus />
          {i18n.core.action.add}
        </Button>
      ) : (
        <span className="inline-flex items-center gap-2">
          <span>{summary.amounts.map(formatAmountPerPeriod).join(" / ")}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            nativeButton={false}
            aria-label={i18n.core.action.edit}
            {...focus}
            render={<Link to={pensionPath(summary)} />}
            {...testId(testIds.insurances.pension)}
          >
            <Pencil />
          </Button>
        </span>
      )}
    </TableCell>
  );
};
