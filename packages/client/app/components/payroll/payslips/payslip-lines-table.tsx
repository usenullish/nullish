import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipLineContributionType } from "@usenullish/nullish-schema/db";
import { Amount } from "~/components/core/amount";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { Pagination } from "~/components/core/pagination";
import { SortableHeader } from "~/components/core/sortable-header";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePayslipLineContributionLabel } from "~/components/payroll/payslips/_payslip-line-contribution-label.hooks";
import { useFormatNumber } from "~/kit/format/number.hooks";
import { PayslipContributionActions } from "~/components/payroll/payslips/payslip-contribution-actions";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type PayslipLineContributionSummary =
  Api["PayslipLineContributionSummaries"]["Client"]["PayslipLineContributionSummary"];

export const PayslipLinesTable = ({
  lineContributionSummaries,
  currency,
  wageTypes,
  editable,
  payslipPath,
}: {
  lineContributionSummaries: PayslipLineContributionSummary[];
  currency: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["currency"];
  wageTypes: WageTypeSummary[];
  editable: boolean;
  payslipPath: string;
}) => {
  const { i18n } = useI18n();
  const label = usePayslipLineContributionLabel({ wageTypes });
  const formatNumber = useFormatNumber();

  const signedEmployeeAmount = ({
    type,
    employee: { amount },
  }: PayslipLineContributionSummary): PayslipLineContributionSummary["employee"]["amount"] =>
    nonNullish(amount) && type === PayslipLineContributionType.CONTRIBUTION ? -amount : amount;

  const typeLabels: Record<PayslipLineContributionType, string> = {
    [PayslipLineContributionType.LINE]: i18n.lines.text.title,
    [PayslipLineContributionType.CONTRIBUTION]: i18n.navigation.contributions,
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xs font-medium">{i18n.lines.text.title}</h2>

      <ListFilters>
        <FilterSelect
          name="type"
          label={i18n.core.label.type}
          options={Object.values(PayslipLineContributionType).map((value) => ({
            value,
            label: typeLabels[value],
          }))}
        />
      </ListFilters>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.wages.label.wage_type}</TableHead>
            <SortableHeader field="quantity" label={i18n.lines.label.quantity} />
            <SortableHeader field="unitPrice" label={i18n.lines.label.unit_price} />
            <SortableHeader field="base" label={i18n.contributions.label.base} />
            <SortableHeader field="rate" label={i18n.core.label.rate} />
            <TableHead className="text-right">{i18n.contributions.payer.employee}</TableHead>
            <TableHead className="text-right">{i18n.contributions.payer.employer}</TableHead>
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {lineContributionSummaries.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-muted-foreground">
                <ListEmpty label={i18n.lines.text.empty} />
              </TableCell>
            </TableRow>
          ) : (
            lineContributionSummaries.map((summary) => {
              const employeeAmount = signedEmployeeAmount(summary);

              return (
                <TableRow
                  key={summary.employee.id ?? summary.employer.id}
                  {...testId(testIds.payslips.line)}
                >
                  <TableCell>{label(summary)}</TableCell>
                  <TableCell className="tabular-nums">{summary.quantity}</TableCell>
                  <TableCell className="tabular-nums">
                    {nonNullish(summary.unitPrice) && (
                      <Amount amount={summary.unitPrice} currencyCode={currency} />
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {nonNullish(summary.base) && (
                      <Amount amount={summary.base} currencyCode={currency} />
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {nonNullish(summary.rate) &&
                      `${formatNumber({ value: summary.rate, maximumFractionDigits: 4 })} %`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {nonNullish(employeeAmount) && (
                      <Amount amount={employeeAmount} currencyCode={currency} />
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {nonNullish(summary.employer.amount) && (
                      <Amount amount={summary.employer.amount} currencyCode={currency} />
                    )}
                  </TableCell>
                  <TableCell className="w-px">
                    {nonNullish(summary.contributionType) && (
                      <PayslipContributionActions
                        summary={summary}
                        contributionType={summary.contributionType}
                        editable={editable}
                        payslipPath={payslipPath}
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <Pagination count={lineContributionSummaries.length} />
    </div>
  );
};
