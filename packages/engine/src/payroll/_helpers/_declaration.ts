import {
  earliestDate,
  firstDayOfYearFromYear,
  lastDayOfYearFromYear,
  latestDate,
} from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Reports } from "@usenullish/nullish-schema/reports";

export const employmentDatesInYear = ({
  employment: { startOn, endOn },
  year,
}: {
  employment: Pick<Records["Payroll"]["Employments"]["Select"], "startOn" | "endOn">;
} & Pick<Records["Payroll"]["EmploymentAggregates"]["Select"], "year">): Pick<
  Reports["SalaryDeclaration"]["Result"]["lines"][number],
  "startOn" | "endOn"
> => ({
  startOn: latestDate([startOn, firstDayOfYearFromYear(year)]),
  endOn: earliestDate([endOn ?? lastDayOfYearFromYear(year), lastDayOfYearFromYear(year)]),
});
