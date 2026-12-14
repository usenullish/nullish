import type { LoaderFunctionArgs } from "react-router";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { PayslipLinesServer } from "~/context/server/payslips+lines.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";

export const loadPayslip = async (args: LoaderFunctionArgs) => {
  const [payslipSummary, lines, wageTypes] = await Promise.all([
    PayslipSummariesServer.create().getPayslipSummary(args),
    PayslipLinesServer.create().listLinesByPayslipId(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  return { payslipSummary, lines, wageTypes };
};
