import { WageRecurrence } from "@usenullish/nullish-schema/db";
import type { PayslipWage } from "./drafts";
import { countThirtyDays, unitPriceProRata, unitPriceYearProRata } from "./thirty-days";

export const lineUnitPrice = ({
  payslipWage: {
    wage: { unitPrice, recurrence },
    days,
  },
  batchDays,
}: {
  payslipWage: PayslipWage;
  batchDays: number;
}): bigint => {
  switch (recurrence) {
    case WageRecurrence.MONTHLY:
      return unitPriceProRata({ unitPrice, days: countThirtyDays(days), batchDays });
    case WageRecurrence.YEARLY:
      return unitPriceYearProRata({ unitPrice, days: countThirtyDays(days) });
    case WageRecurrence.ONE_TIME:
      return unitPrice;
  }
};
