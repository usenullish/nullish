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

// For each payslip, whether the employee pays the AHV/IV/EO, the ALV, and gets the retiree allowance.
// - AHV/IV/EO: from the 1st of January after they turn 17, unless the employment is exempt;
// - ALV: the same, until the month they retire;
// - retiree allowance: from the month after they retire, unless they waive it for the year.
// Swissdec ELM 6.0.1, Kap. 8.1.1 AHV-/ALV-Beitragspflicht, Kap. 8.1.5 Rentnerfreibetrag
//
// Note: a view, because these rules written in the draft-payslips job make it way too hard to follow.
export const PayslipStatutoryScopeView = PayrollSchema.view("payslip_statutory_scope")
  .with({ securityBarrier: true })
  .as((qb) => {
    const paysSocialSecurity = sql`not ${EmploymentsSchema.statutoryContributionsExempt} and ${EmployeeAgesView.contributionsStartOn} <= ${PayslipsSchema.endOn}`;

    const afterRetirementMonth = sql`${PayslipsSchema.endOn} >= date_trunc('month', ${EmployeeAgesView.retiresOn}) + interval '1 month'`;

    const payslipYear = sql`extract(year from ${PayslipsSchema.startOn})`;

    const retireeExemptionWaived = exists(
      qb
        .select({ id: ExemptionWaiversSchema.id })
        .from(ExemptionWaiversSchema)
        .where(
          and(
            eq(ExemptionWaiversSchema.employmentId, PayslipsSchema.employmentId),
            eq(ExemptionWaiversSchema.type, ExemptionWaiverType.RETIREE),
            lte(ExemptionWaiversSchema.startYear, payslipYear),
            or(
              isNull(ExemptionWaiversSchema.endYear),
              gte(ExemptionWaiversSchema.endYear, payslipYear),
            ),
          ),
        ),
    );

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
        hasRetireeExemption:
          sql<boolean>`coalesce(${paysSocialSecurity} and ${afterRetirementMonth} and not ${retireeExemptionWaived}, false)`.as(
            "has_retiree_exemption",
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
