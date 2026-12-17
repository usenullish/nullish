import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiEmployeesGetByIdArgs {
  id: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>["id"];
}

export interface ApiWithEmployeeIdArgs {
  employeeId: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>["id"];
}

export interface ApiEmployeeBankRelationsGetByIdArgs {
  id: NonNullable<
    Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationResponse"]["bankRelation"]
  >["id"];
}

export interface ApiWithEmploymentIdArgs {
  employmentId: NonNullable<
    Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]
  >["id"];
}

export interface ApiPositionsGetByIdArgs {
  id: NonNullable<Api["Positions"]["Client"]["GetPositionResponse"]["position"]>["id"];
}

export interface ApiWagesGetByIdArgs {
  id: NonNullable<Api["Wages"]["Client"]["GetWageResponse"]["wage"]>["id"];
}

export interface ApiIndividualContributionAmountsGetByIdArgs {
  id: NonNullable<
    Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountResponse"]["amount"]
  >["id"];
}

export interface ApiEmploymentContributionsGetByIdArgs {
  id: Api["EmploymentContributions"]["Client"]["EmploymentContribution"]["id"];
}

export interface ApiExemptionWaiversGetByIdArgs {
  id: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"]["id"];
}

export interface ApiEmploymentsGetByIdArgs {
  id: NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>["id"];
}

export interface ApiSalaryCertificateAttributesGetByIdArgs {
  id: Api["SalaryCertificateAttributes"]["Client"]["SalaryCertificateAttributes"]["id"];
}

export interface ApiWithSalaryCertificateIdArgs {
  salaryCertificateId: Api["SalaryCertificateSummaries"]["Client"]["SalaryCertificateSummary"]["certificate"]["id"];
}
