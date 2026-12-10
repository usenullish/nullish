import { type DbUserContextArgs } from "@usenullish/nullish-db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { getPosition, insertPosition, updatePosition } from "../../_helpers/positions";
import { ServiceContext } from "../../../_service/service";

type Position = Records["Payroll"]["Positions"]["Select"];
type InsertPosition = Records["Payroll"]["Positions"]["Insert"];

export type ChangePositionServiceArgs = DbUserContextArgs & { positionId: Position["id"] };

export class ChangePositionService extends ServiceContext {
  readonly #positionId: Position["id"];

  private constructor({ positionId, ...rest }: ChangePositionServiceArgs) {
    super(rest);

    this.#positionId = positionId;
  }

  static create(args: ChangePositionServiceArgs): ChangePositionService {
    return new this(args);
  }

  change({ values }: { values: Omit<InsertPosition, "endOn"> }): Promise<Result<Position>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const position = await getPosition({
          tx,
          id: this.#positionId,
          lock: "no key update",
        });

        await updatePosition({
          tx,
          id: position.id,
          values: { endOn: this.#dayBefore(values.startOn) },
        });

        return await insertPosition({
          tx,
          values: {
            ...values,
            organizationId: position.organizationId,
            employmentId: position.employmentId,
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
