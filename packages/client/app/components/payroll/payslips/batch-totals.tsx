import type { Api } from "@usenullish/nullish-schema/server";
import { Amount } from "~/components/core/amount";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const BatchTotals = ({
  batchSummary: { payslips, baseCurrency, totals },
}: {
  batchSummary: Api["BatchSummaries"]["Client"]["BatchSummary"];
}) => {
  const { i18n } = useI18n();

  return (
    <dl className="ml-auto grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-xs tabular-nums">
      <dt className="text-muted-foreground">{i18n.payslips.label.payslips}</dt>
      <dd className="text-right">{payslips.count}</dd>

      <dt className="text-muted-foreground">{i18n.payslips.label.drafts}</dt>
      <dd className="text-right">{payslips.drafts}</dd>

      <dt className="text-muted-foreground">{i18n.payslips.label.gross}</dt>
      <dd className="text-right" {...testId(testIds.batches.gross)}>
        <Amount amount={totals.gross} currencyCode={baseCurrency} />
      </dd>

      <dt className="text-muted-foreground">{i18n.payslips.label.to_pay}</dt>
      <dd className="text-right" {...testId(testIds.batches.toPay)}>
        <Amount amount={totals.toPay} currencyCode={baseCurrency} />
      </dd>
    </dl>
  );
};
