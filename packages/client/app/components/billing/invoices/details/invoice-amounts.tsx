import { useInvoice, useInvoiceAmounts } from "~/context/contexts/invoice.context";
import { Amount } from "~/components/core/amount";
import { useI18n } from "~/kit/i18n/i18n.context";

export const InvoiceAmounts = () => {
  const { i18n } = useI18n();
  const invoice = useInvoice();
  const amounts = useInvoiceAmounts();

  return (
    <dl className="ml-auto grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-xs tabular-nums">
      {[
        {
          label: i18n.invoices.label.rounding_difference,
          amount: amounts.totals.roundingDifference,
        },
        { label: i18n.invoices.label.subtotal, amount: amounts.totals.subtotal },
        { label: i18n.invoices.label.vat, amount: amounts.totals.vat },
        { label: i18n.invoices.label.total, amount: amounts.totals.total },
        { label: i18n.invoices.label.paid, amount: amounts.balance.paid },
        { label: i18n.invoices.label.remaining, amount: amounts.balance.remaining },
      ].map(({ label, amount }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right">
            <Amount amount={amount} currencyCode={invoice.currency} />
          </dd>
        </div>
      ))}
    </dl>
  );
};
