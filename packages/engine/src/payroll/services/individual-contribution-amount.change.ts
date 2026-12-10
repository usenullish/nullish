import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import type { LockStrength } from "drizzle-orm/pg-core";
import {
  getIndividualContributionAmount,
  insertIndividualContributionAmount,
  updateIndividualContributionAmount,
} from "../_helpers/individual-contribution-amounts";
import { StartEndService } from "./_start-end";

type IndividualContributionAmount = Records["Payroll"]["IndividualContributionAmounts"]["Select"];
type InsertIndividualContributionAmount =
  Records["Payroll"]["IndividualContributionAmounts"]["Insert"];

type ChangeIndividualContributionAmountValues = Omit<
  InsertIndividualContributionAmount,
  "endOn" | "contribution" | "code" | "payer"
>;

export type ChangeIndividualContributionAmountServiceArgs = DbUserContextArgs & {
  individualContributionAmountId: IndividualContributionAmount["id"];
};

export class ChangeIndividualContributionAmountService extends StartEndService<
  IndividualContributionAmount,
  ChangeIndividualContributionAmountValues
> {
  private constructor({
    individualContributionAmountId,
    ...rest
  }: ChangeIndividualContributionAmountServiceArgs) {
    super({ id: individualContributionAmountId, ...rest });
  }

  static create(
    args: ChangeIndividualContributionAmountServiceArgs,
  ): ChangeIndividualContributionAmountService {
    return new this(args);
  }

  protected _get(args: {
    tx: Tx;
    id: IndividualContributionAmount["id"];
    lock: LockStrength;
  }): Promise<IndividualContributionAmount> {
    return getIndividualContributionAmount(args);
  }

  protected _updateEndOn({
    tx,
    id,
    endOn,
  }: {
    tx: Tx;
    id: IndividualContributionAmount["id"];
    endOn: Date;
  }): Promise<IndividualContributionAmount> {
    return updateIndividualContributionAmount({ tx, id, values: { endOn } });
  }

  protected _insert({
    tx,
    current,
    values,
  }: {
    tx: Tx;
    current: IndividualContributionAmount;
    values: ChangeIndividualContributionAmountValues;
  }): Promise<IndividualContributionAmount> {
    return insertIndividualContributionAmount({
      tx,
      values: {
        ...values,
        organizationId: current.organizationId,
        employmentId: current.employmentId,
        contribution: current.contribution,
        code: current.code,
        payer: current.payer,
      },
    });
  }
}
