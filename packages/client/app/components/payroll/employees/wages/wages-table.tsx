import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pagination } from "~/components/core/pagination";
import { SortableHeader } from "~/components/core/sortable-header";
import { WageActions } from "~/components/payroll/employees/wages/wage-actions";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useOptionalCurrencies } from "~/context/contexts/currencies.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useWageTypeName } from "~/kit/data/wage-types.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Wage = Api["Wages"]["Client"]["Wage"];

export const WagesTable = ({
  wages,
  wagesPath,
  wageTypes,
}: {
  wages: Wage[];
  wagesPath: string;
  wageTypes: WageTypeSummary[];
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const formatAmount = useFormatAmount();
  const wageTypeName = useWageTypeName();
  const currencies = useOptionalCurrencies();

  const wageTypeOf = ({ wageTypeId }: Wage): string => {
    const summary = wageTypes.find(({ wageType: { id } }) => id === wageTypeId);

    return nonNullish(summary) ? wageTypeName(summary.wageType) : "";
  };

  const formatWageAmount = ({ quantity, unitPrice, currency: code }: Wage): string => {
    const currency = currencies?.find((currency) => currency.code === code);

    const amount = nonNullish(currency)
      ? (formatAmount({ currency, amount: unitPrice }) ?? "")
      : "";

    return quantity === 1 ? amount : `${quantity} × ${amount}`;
  };

  const paidOf = ({ recurrence, startOn, endOn }: Wage): string =>
    recurrence === WageRecurrence.ONE_TIME
      ? replacePlaceholders(i18n.wages.text.paid_once_on, { "{date}": formatDate(startOn) })
      : isNullish(endOn)
        ? replacePlaceholders(
            recurrence === WageRecurrence.YEARLY
              ? i18n.wages.text.paid_yearly_from
              : i18n.wages.text.paid_from,
            { "{date}": formatDate(startOn) },
          )
        : replacePlaceholders(
            recurrence === WageRecurrence.YEARLY
              ? i18n.wages.text.paid_yearly_between
              : i18n.wages.text.paid_between,
            {
              "{startOn}": formatDate(startOn),
              "{endOn}": formatDate(endOn),
            },
          );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.wages.label.wage_type}</TableHead>
            <TableHead className="text-right">{i18n.wages.label.unit_price}</TableHead>
            <SortableHeader field="startOn" label={i18n.wages.label.recurrence} />
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {wages.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-muted-foreground">
                {i18n.wages.text.empty}
              </TableCell>
            </TableRow>
          ) : (
            wages.map((wage) => (
              <TableRow key={wage.id} {...testId(testIds.wages.wage)}>
                <TableCell>{wageTypeOf(wage)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatWageAmount(wage)}</TableCell>
                <TableCell>{paidOf(wage)}</TableCell>
                <TableCell className="w-px">
                  <WageActions wage={wage} wagePath={`${wagesPath}/${wage.id}`} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={wages.length} />
    </>
  );
};
