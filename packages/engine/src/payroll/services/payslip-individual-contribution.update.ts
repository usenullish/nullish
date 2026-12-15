import type { DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { ContributionAmountMethod } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { ServiceContext } from "../../_service/service";
import { updatePayslipIndividualContribution } from "../_helpers/payslip-individual-contributions";

type SelectPayslipIndividualContribution =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];
type UpdatePayslipIndividualContribution = Omit<
  Records["Payroll"]["PayslipIndividualContributions"]["Update"],
  "amountMethod"
>;

export type UpdatePayslipIndividualContributionServiceArgs = DbUserContextArgs & {
  payslipIndividualContributionId: SelectPayslipIndividualContribution["id"];
};

export class UpdatePayslipIndividualContributionService extends ServiceContext {
  readonly #payslipIndividualContributionId: SelectPayslipIndividualContribution["id"];

  private constructor({
    payslipIndividualContributionId,
    ...rest
  }: UpdatePayslipIndividualContributionServiceArgs) {
    super(rest);

    this.#payslipIndividualContributionId = payslipIndividualContributionId;
  }

  static create(
    args: UpdatePayslipIndividualContributionServiceArgs,
  ): UpdatePayslipIndividualContributionService {
    return new this(args);
  }

  update({
    values,
  }: {
    values: UpdatePayslipIndividualContribution;
  }): Promise<Result<SelectPayslipIndividualContribution>> {
    return tryCatch(async () => {
      return await this._withAuth(
        async (tx) =>
          await updatePayslipIndividualContribution({
            tx,
            id: this.#payslipIndividualContributionId,
            values: { ...values, amountMethod: ContributionAmountMethod.MANUAL },
          }),
      );
    });
  }
}
