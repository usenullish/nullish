import { startTransition, useCallback, useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";

type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];

export const usePayslipsSelection = ({
  payslipSummaries,
  statuses,
}: {
  payslipSummaries: PayslipSummary[];
  statuses: PayslipSummary["payslip"]["status"][];
}) => {
  const [selection, setSelection] = useState<
    ReadonlyMap<PayslipSummary["payslip"]["id"], PayslipSummary>
  >(() => new Map());

  const clear = useCallback(() => startTransition(() => setSelection(new Map())), []);

  const toggle = (summary: PayslipSummary) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        if (next.has(summary.payslip.id)) {
          next.delete(summary.payslip.id);
        } else {
          next.set(summary.payslip.id, summary);
        }
        return next;
      }),
    );

  const toggleAll = (checked: boolean) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        payslipSummaries
          .filter(({ payslip }) => statuses.includes(payslip.status))
          .forEach((summary) =>
            checked ? next.set(summary.payslip.id, summary) : next.delete(summary.payslip.id),
          );
        return next;
      }),
    );

  return { selection, clear, toggle, toggleAll };
};
