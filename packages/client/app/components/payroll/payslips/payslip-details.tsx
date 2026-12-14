import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import { Badge } from "~/ui/components/badge";
import { Amount } from "~/components/core/amount";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PayslipDetails = ({
  payslipSummary: { payslip, employee, aggregates },
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const accountingSettings = useAccountingSettings();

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
      <div className="flex items-center gap-2">
        <h1 className="text-xs font-medium">
          {employee.firstName} {employee.lastName}
        </h1>
        <Badge variant={payslip.status === PayslipStatus.DRAFT ? "outline" : "secondary"}>
          {i18n.payslips.status[payslip.status]}
        </Badge>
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
