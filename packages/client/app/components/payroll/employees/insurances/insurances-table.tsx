import { isNullish, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { InsuranceActions } from "~/components/payroll/employees/insurances/insurance-actions";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import { IndividualContributionAmountActions } from "~/components/payroll/employees/insurances/individual-contribution-amount-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useOptionalCurrencies } from "~/context/contexts/currencies.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type IndividualContributionAmount =
  Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];

export const InsurancesTable = ({
  contributions,
  amounts,
  amountsPath,
}: {
  contributions: Api["EmploymentContributions"]["Client"]["EmploymentContribution"][];
  amounts: IndividualContributionAmount[];
  amountsPath: string;
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const formatAmount = useFormatAmount();
  const currencies = useOptionalCurrencies();
  const insuranceLabel = useInsuranceLabel();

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
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.insurances.label.insurance}</TableHead>
          <TableHead>{i18n.insurances.label.amount}</TableHead>
          <TableHead>{i18n.insurances.label.start_on}</TableHead>
          <TableHead>{i18n.insurances.label.end_on}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {contributions.length === 0 && amounts.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="text-muted-foreground">
              {i18n.insurances.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          <>
            {contributions.map((contribution) => (
              <TableRow key={contribution.id} {...testId(testIds.employeeInsurances.contribution)}>
                <TableCell>{insuranceLabel(contribution)}</TableCell>
                <TableCell />
                <TableCell />
                <TableCell />
                <TableCell className="w-px">
                  <InsuranceActions contribution={contribution} />
                </TableCell>
              </TableRow>
            ))}

            {amounts.map((amount) => (
              <TableRow key={amount.id} {...testId(testIds.pensions.pension)}>
                <TableCell>
                  {i18n.lexicon.payroll.contributions.occupational_pension}
                  {isNullish(amount.code) ? null : ` · ${amount.code}`}
                </TableCell>
                <TableCell className="tabular-nums">{formatAmountPerPeriod(amount)}</TableCell>
                <TableCell>{formatDate(amount.startOn)}</TableCell>
                <TableCell>{nonNullish(amount.endOn) ? formatDate(amount.endOn) : null}</TableCell>
                <TableCell className="w-px">
                  <IndividualContributionAmountActions
                    amount={amount}
                    amountPath={`${amountsPath}/${amount.id}`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </>
        )}
      </TableBody>
    </Table>
  );
};
