import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import {
  assertArrayAtLeastOne,
  assertNonNullish,
  isArrayAtLeastOne,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  InsuranceAction,
  type Services,
  ServicesSchema,
} from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import {
  deleteEmploymentContributions,
  insertEmploymentContributions,
} from "../_helpers/employment-contributions";
import { listOrganizationContributionRates } from "../_helpers/organization-contribution-rates";

type EmploymentContribution = Records["Payroll"]["EmploymentContributions"]["Select"];
type UpdateInsurancesArgs = Services["Payroll"]["UpdateInsurances"]["Args"];
type UpdateInsurancesResult = Services["Payroll"]["UpdateInsurances"]["Result"];
type Insurance = UpdateInsurancesArgs["insurances"][number];
type InsureInsurance = Extract<Insurance, { action: InsuranceAction.INSURE }>;
type RemoveInsurance = Extract<Insurance, { action: InsuranceAction.REMOVE }>;

class InsuranceNotFoundError extends EngineError {}

export class UpdateInsurancesService extends ServiceContext {
  private constructor(args: DbUserContextArgs) {
    super(args);
  }

  static create(args: DbUserContextArgs): UpdateInsurancesService {
    return new this(args);
  }

  update(args: UpdateInsurancesArgs): Promise<Result<UpdateInsurancesResult>> {
    return tryCatch(async () => {
      const { insurances } = ServicesSchema.PayrollSchema.UpdateInsurancesArgsSchema.parse(args);

      return await this._withAuth(async (tx): Promise<UpdateInsurancesResult> => {
        const removed = await this.#remove({
          tx,
          insurances: insurances.filter(
            (insurance): insurance is RemoveInsurance =>
              insurance.action === InsuranceAction.REMOVE,
          ),
        });

        const insured = await this.#insure({
          tx,
          insurances: insurances.filter(
            (insurance): insurance is InsureInsurance =>
              insurance.action === InsuranceAction.INSURE,
          ),
        });

        return { insured, removed };
      });
    });
  }

  async #remove({
    tx,
    insurances,
  }: {
    tx: Tx;
    insurances: RemoveInsurance[];
  }): Promise<EmploymentContribution[]> {
    if (!isArrayAtLeastOne(insurances)) {
      return [];
    }

    const uniqueIds = [
      ...new Set(insurances.map(({ employmentContributionId }) => employmentContributionId)),
    ];

    assertArrayAtLeastOne(uniqueIds);

    const removed = await deleteEmploymentContributions({ tx, ids: uniqueIds });

    if (removed.length !== uniqueIds.length) {
      throw new InsuranceNotFoundError("An insurance to remove does not exist");
    }

    return removed;
  }

  async #insure({
    tx,
    insurances,
  }: {
    tx: Tx;
    insurances: InsureInsurance[];
  }): Promise<EmploymentContribution[]> {
    if (!isArrayAtLeastOne(insurances)) {
      return [];
    }

    const uniqueRateIds = [
      ...new Set(
        insurances.map(({ organizationContributionRateId }) => organizationContributionRateId),
      ),
    ];

    assertArrayAtLeastOne(uniqueRateIds);

    const rates = await listOrganizationContributionRates({ tx, ids: uniqueRateIds });

    if (rates.length !== uniqueRateIds.length) {
      throw new InsuranceNotFoundError("A contribution rate to insure in does not exist");
    }

    const values = insurances.map(({ employmentId, organizationContributionRateId }) => {
      const rate = rates.find(({ id }) => id === organizationContributionRateId);
      assertNonNullish(rate);

      return {
        organizationId: rate.organizationId,
        employmentId,
        contribution: rate.contribution,
        code: rate.code,
      };
    });

    assertArrayAtLeastOne(values);

    return await insertEmploymentContributions({ tx, values });
  }
}
