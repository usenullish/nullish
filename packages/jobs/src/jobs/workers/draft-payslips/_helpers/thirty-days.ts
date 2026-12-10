const dayIndex = ({ date, end }: { date: Date; end: boolean }): number => {
  const lastDayOfMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return end && date.getUTCDate() === lastDayOfMonth ? 30 : Math.min(date.getUTCDate(), 30);
};

const monthIndex = (date: Date): number => date.getUTCFullYear() * 12 + date.getUTCMonth();

// Every month counts 30 days, e.g. 15 to 31 March is 16 days.
// Swissdec ELM 6.0.1, Kap. 8.7.3.1 Beitragsdauer: "Ganze Kalendermonate werden mit 30 Tagen gezählt."
export const countThirtyDays = ({ startOn, endOn }: { startOn: Date; endOn: Date }): number =>
  (monthIndex(endOn) - monthIndex(startOn)) * 30 +
  dayIndex({ date: endOn, end: true }) -
  dayIndex({ date: startOn, end: false }) +
  1;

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
