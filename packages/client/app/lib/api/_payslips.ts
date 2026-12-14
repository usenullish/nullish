import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiPayslipsGetByIdArgs {
  id: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];
}

export interface ApiWithPayslipIdArgs {
  payslipId: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];
}
