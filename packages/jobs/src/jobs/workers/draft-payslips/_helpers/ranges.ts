import type { Option } from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";

type Batch = Records["Payroll"]["Batches"]["Select"];

type Range = Pick<Batch, "startOn" | "endOn">;
type OpenRange = Pick<Range, "startOn"> & { endOn: Range["endOn"] | null };

// The dates two ranges share, none when they do not meet. E.g. with a payslip from 1 to 31 March:
// - a wage from 1 January, without end: 1 to 31 March
// - a raise on 20 March: 20 to 31 March
// - an amount ended on 28 February: none
export const overlap = ({ range, other }: { range: Range; other: OpenRange }): Option<Range> => {
  const startOn = other.startOn > range.startOn ? other.startOn : range.startOn;
  const endOn = other.endOn === null || other.endOn > range.endOn ? range.endOn : other.endOn;

  return startOn <= endOn ? { startOn, endOn } : undefined;
};
