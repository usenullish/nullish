import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipDetails } from "~/components/payroll/payslips/payslip-details";
import { PayslipLinesTable } from "~/components/payroll/payslips/payslip-lines-table";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";

export const Payslip = ({
  payslipSummary,
  lineContributionSummaries,
  wageTypes,
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
  lineContributionSummaries: Api["PayslipLineContributionSummaries"]["Client"]["PayslipLineContributionSummary"][];
  wageTypes: WageTypeSummary[];
}) => (
  <div className="flex flex-col gap-8">
    <PayslipDetails payslipSummary={payslipSummary} />

    <PayslipLinesTable
      lineContributionSummaries={lineContributionSummaries}
      currency={payslipSummary.payslip.currency}
      wageTypes={wageTypes}
    />
  </div>
);
