import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import { Link } from "react-router";
import { Badge } from "~/ui/components/badge";
import { Button } from "~/ui/components/button";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { Amount } from "~/components/core/amount";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PayslipDetails = ({
  payslipSummary: { payslip, employee, aggregates },
  payslipPath,
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
  payslipPath: string;
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const accountingSettings = useOptionalAccountingSettings();

  const rows = [
    {
      label: i18n.payslips.label.dates,
      value: `${formatDate(payslip.startOn)} – ${formatDate(payslip.endOn)}`,
    },
    ...(payslip.currency === accountingSettings?.baseCurrency
      ? []
      : [
          {
            label: i18n.core.label.currency,
            value: `${payslip.currency} × ${payslip.exchangeRate}`,
          },
        ]),
    {
      label: i18n.payslips.label.gross,
      value: <Amount amount={aggregates.grossAmount} currencyCode={payslip.currency} />,
    },
    {
      label: i18n.payslips.label.to_pay,
      value: <Amount amount={aggregates.toPayAmount} currencyCode={payslip.currency} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xs font-medium">
            {employee.firstName} {employee.lastName}
          </h1>
          <Badge
            variant={payslip.status === PayslipStatus.DRAFT ? "outline" : "secondary"}
            {...testId(testIds.payslips.status)}
          >
            {i18n.payslips.status[payslip.status]}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {payslip.status === PayslipStatus.ISSUED && (
            <WriteGuard>
              <Button
                nativeButton={false}
                render={<Link to={`${payslipPath}/pay`} />}
                {...testId(testIds.payslips.pay)}
              >
                {i18n.payslips.action.pay}
              </Button>
            </WriteGuard>
          )}

          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={`${payslipPath}/pdf`} />}
            {...testId(testIds.payslips.print)}
          >
            {i18n.payslips.action.print}
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
        {rows.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
