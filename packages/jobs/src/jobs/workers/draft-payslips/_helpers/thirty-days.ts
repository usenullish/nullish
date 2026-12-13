// An entry or exit on the last day of a month counts as the 30th, e.g. an entry on 28 February is one
// day. Swissdec ELM 6.0.1, Kap. 8.7.3.1: "Ist der Ein- bzw. Austrittstag der 28. oder 29. Februar,
// dann ist mit dem 30. als Ein- bzw. Austrittstag zu rechnen."
const dayIndex = (date: Date): number => {
  const lastDayOfMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return date.getUTCDate() === lastDayOfMonth ? 30 : Math.min(date.getUTCDate(), 30);
};

const monthIndex = (date: Date): number => date.getUTCFullYear() * 12 + date.getUTCMonth();

// Every month counts 30 days, e.g. 15 to 31 March is 16 days.
// Swissdec ELM 6.0.1, Kap. 8.7.3.1 Beitragsdauer: "Ganze Kalendermonate werden mit 30 Tagen gezählt."
export const countThirtyDays = ({ startOn, endOn }: { startOn: Date; endOn: Date }): number =>
  (monthIndex(endOn) - monthIndex(startOn)) * 30 + dayIndex(endOn) - dayIndex(startOn) + 1;

// For example, with a monthly salary of 6,000 and an entry on the 15th,
// the employee works 16 of 30 days, so 6,000 × 16 / 30 = 3,200.
export const unitPriceProRata = ({
  unitPrice,
  days,
  batchDays,
}: {
  unitPrice: bigint;
  days: number;
  batchDays: number;
}): bigint =>
  days >= batchDays
    ? unitPrice
    : (unitPrice * BigInt(days) * 2n + BigInt(batchDays)) / (BigInt(batchDays) * 2n);
