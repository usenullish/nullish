import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiPayslipsGetByIdArgs {
  id: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];
}

export interface ApiPayslipStatutoryContributionsGetByIdArgs {
  id: Api["PayslipStatutoryContributions"]["Client"]["PayslipStatutoryContribution"]["id"];
}

export interface ApiPayslipOrganizationContributionsGetByIdArgs {
  id: Api["PayslipOrganizationContributions"]["Client"]["PayslipOrganizationContribution"]["id"];
}

export interface ApiPayslipIndividualContributionsGetByIdArgs {
  id: Api["PayslipIndividualContributions"]["Client"]["PayslipIndividualContribution"]["id"];
}

export interface ApiPayslipStatutoryAdminCostsGetByIdArgs {
  id: Api["PayslipStatutoryAdminCosts"]["Client"]["PayslipStatutoryAdminCost"]["id"];
}

export interface ApiWithPayslipIdArgs {
  payslipId: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];
}
