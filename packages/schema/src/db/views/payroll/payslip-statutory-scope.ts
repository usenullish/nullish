import { and, eq, exists, gte, isNull, lte, or, sql } from "drizzle-orm";
import { ExemptionWaiverType } from "../../constants/contributions";
import {
  EmploymentsSchema,
  ExemptionWaiversSchema,
  PayrollSchema,
  PayslipsSchema,
} from "../../schemas";
import { orgSubscriptionIsValid, userBelongsToOrg } from "../../schemas/_policies";
import { EmployeeAgesView } from "./employee-ages";

// For each payslip, whether the employee pays the AHV/IV/EO, the ALV, and gets the retiree or the small
// salary exemption.
// - AHV/IV/EO: from the 1st of January after they turn 17, unless the employment is exempt;
// - ALV: the same, until the month they retire;
// - retiree exemption: from the month after they retire, unless they waive it for the year;
// - small salary exemption: whenever they pay, unless they waive it for the year or get the retiree
//   exemption, since the two do not add up (AHV/IV Merkblatt 2.04, Ziffer 2).
// Swissdec ELM 6.0.1, Kap. 8.1.1 AHV-/ALV-Beitragspflicht, Kap. 8.1.4 AHV-/ALV-freie Personen,
// Kap. 8.1.5 Rentnerfreibetrag
//
// Note: a view, because these rules written in the draft-payslips job make it way too hard to follow.
export const PayslipStatutoryScopeView = PayrollSchema.view("payslip_statutory_scope")
  .with({ securityBarrier: true })
  .as((qb) => {
    const paysSocialSecurity = sql`not ${EmploymentsSchema.statutoryContributionsExempt} and ${EmployeeAgesView.contributionsStartOn} <= ${PayslipsSchema.endOn}`;

    const afterRetirementMonth = sql`${PayslipsSchema.endOn} >= date_trunc('month', ${EmployeeAgesView.retiresOn}) + interval '1 month'`;

    const payslipYear = sql`extract(year from ${PayslipsSchema.startOn})`;

    const exemptionWaived = (type: ExemptionWaiverType) =>
      exists(
        qb
          .select({ id: ExemptionWaiversSchema.id })
          .from(ExemptionWaiversSchema)
          .where(
            and(
              eq(ExemptionWaiversSchema.employmentId, PayslipsSchema.employmentId),
              eq(ExemptionWaiversSchema.type, type),
              lte(ExemptionWaiversSchema.startYear, payslipYear),
              or(
                isNull(ExemptionWaiversSchema.endYear),
                gte(ExemptionWaiversSchema.endYear, payslipYear),
              ),
            ),
          ),
      );

    const hasRetireeExemption = sql`${paysSocialSecurity} and ${afterRetirementMonth} and not ${exemptionWaived(ExemptionWaiverType.RETIREE)}`;

    return qb
      .select({
        payslipId: sql<string>`${PayslipsSchema.id}`.as("payslip_id"),
        organizationId: PayslipsSchema.organizationId,
        paysSocialSecurity: sql<boolean>`coalesce(${paysSocialSecurity}, false)`.as(
          "pays_social_security",
        ),
        paysUnemploymentInsurance:
          sql<boolean>`coalesce(${paysSocialSecurity} and not (${afterRetirementMonth}), false)`.as(
            "pays_unemployment_insurance",
          ),
        hasRetireeExemption: sql<boolean>`coalesce(${hasRetireeExemption}, false)`.as(
          "has_retiree_exemption",
        ),
        hasSmallSalaryExemption:
          sql<boolean>`coalesce(${paysSocialSecurity} and not (${hasRetireeExemption}) and not ${exemptionWaived(ExemptionWaiverType.SMALL_SALARY)}, false)`.as(
            "has_small_salary_exemption",
          ),
      })
      .from(PayslipsSchema)
      .innerJoin(EmploymentsSchema, eq(EmploymentsSchema.id, PayslipsSchema.employmentId))
      .innerJoin(EmployeeAgesView, eq(EmployeeAgesView.employeeId, EmploymentsSchema.employeeId))
      .where(
        and(
          userBelongsToOrg({ organizationId: PayslipsSchema.organizationId }),
          orgSubscriptionIsValid({ organizationId: PayslipsSchema.organizationId }),
        ),
      );
  });
