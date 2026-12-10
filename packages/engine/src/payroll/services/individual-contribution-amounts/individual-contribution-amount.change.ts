import { type DbUserContextArgs } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import {
  getIndividualContributionAmount,
  insertIndividualContributionAmount,
  updateIndividualContributionAmount,
} from "../../_helpers/individual-contribution-amounts";
import { ServiceContext } from "../../../_service/service";

type IndividualContributionAmount = Records["Payroll"]["IndividualContributionAmounts"]["Select"];
type InsertIndividualContributionAmount =
  Records["Payroll"]["IndividualContributionAmounts"]["Insert"];

export type ChangeIndividualContributionAmountServiceArgs = DbUserContextArgs & {
  individualContributionAmountId: IndividualContributionAmount["id"];
};

export class ChangeIndividualContributionAmountService extends ServiceContext {
  readonly #individualContributionAmountId: IndividualContributionAmount["id"];

  private constructor({
    individualContributionAmountId,
    ...rest
  }: ChangeIndividualContributionAmountServiceArgs) {
    super(rest);

    this.#individualContributionAmountId = individualContributionAmountId;
  }

  static create(
    args: ChangeIndividualContributionAmountServiceArgs,
  ): ChangeIndividualContributionAmountService {
    return new this(args);
  }

  // TODO: duplicated change three times
  change({
    values,
  }: {
    values: Omit<InsertIndividualContributionAmount, "endOn" | "contribution" | "code" | "payer">;
  }): Promise<Result<IndividualContributionAmount>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const amount = await getIndividualContributionAmount({
          tx,
          id: this.#individualContributionAmountId,
          lock: "no key update",
        });

        await updateIndividualContributionAmount({
          tx,
          id: amount.id,
          values: { endOn: this.#dayBefore(values.startOn) },
        });

        return await insertIndividualContributionAmount({
          tx,
          values: {
            ...values,
            organizationId: amount.organizationId,
            employmentId: amount.employmentId,
            contribution: amount.contribution,
            code: amount.code,
            payer: amount.payer,
          },
        });
      });
    });
  }

  // TODO: duplicated and to be replaced
  #dayBefore(date: Date): Date {
    const dayBefore = new Date(date);
    dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
    return dayBefore;
  }
}
