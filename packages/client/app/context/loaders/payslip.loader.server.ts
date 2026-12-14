import type { LoaderFunctionArgs } from "react-router";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { PayslipLineContributionSummariesServer } from "~/context/server/payslips+line-contribution-summaries.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";

export const loadPayslip = async (args: LoaderFunctionArgs) => {
  const [payslipSummary, lineContributionSummaries, wageTypes] = await Promise.all([
    PayslipSummariesServer.create().getPayslipSummary(args),
    PayslipLineContributionSummariesServer.create().listLineContributionSummariesByPayslipId(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  return { payslipSummary, lineContributionSummaries, wageTypes };
};
