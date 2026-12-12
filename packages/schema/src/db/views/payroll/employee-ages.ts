import { and, eq, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { EmployeesSchema, PayrollSchema, StatutoryAgesSchema } from "../../schemas";
import { orgSubscriptionIsValid, userBelongsToOrg } from "../../schemas/_policies";

// When the employee was born + a number of months representing an age
const ageReachedOn = (months: AnyPgColumn | SQL): SQL =>
  sql`(${EmployeesSchema.bornOn} + make_interval(months => ${months}))::date`;

const ageApplies = (months: AnyPgColumn): SQL => {
  // Rounds the age down to whole years: 64 years and 6 months becomes 64 years
  const wholeYears = ageReachedOn(sql`${months} / 12 * 12`);

  return sql`${StatutoryAgesSchema.startOn} <= ${wholeYears} and (${StatutoryAgesSchema.endOn} is null or ${wholeYears} <= ${StatutoryAgesSchema.endOn})`;
};


// For each employee, the date from which they owe the AHV/ALV contributions and the date they retire.
// Swissdec ELM 6.0.1, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
export const EmployeeAgesView = PayrollSchema.view("employee_ages")
  .with({ securityBarrier: true })
  .as((qb) =>
    qb
      .select({
        employeeId: sql<string>`${EmployeesSchema.id}`.as("employee_id"),
        organizationId: EmployeesSchema.organizationId,
        contributionsStartOn:
          sql`min(case when ${ageApplies(StatutoryAgesSchema.contributionStartAgeMonths)} then (date_trunc('year', ${ageReachedOn(StatutoryAgesSchema.contributionStartAgeMonths)}) + interval '1 year')::date end)`
            .mapWith(EmployeesSchema.bornOn)
            .as("contributions_start_on"),
        retiresOn:
          sql`min(case when ${ageApplies(StatutoryAgesSchema.retirementAgeMonths)} then ${ageReachedOn(StatutoryAgesSchema.retirementAgeMonths)} end)`
            .mapWith(EmployeesSchema.bornOn)
            .as("retires_on"),
      })
      .from(EmployeesSchema)
      .leftJoin(StatutoryAgesSchema, eq(StatutoryAgesSchema.legalSex, EmployeesSchema.legalSex))
      .where(
        and(
          userBelongsToOrg({ organizationId: EmployeesSchema.organizationId }),
          orgSubscriptionIsValid({ organizationId: EmployeesSchema.organizationId }),
        ),
      )
      .groupBy(EmployeesSchema.id),
  );
