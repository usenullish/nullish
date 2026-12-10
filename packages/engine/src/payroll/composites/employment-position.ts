import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext } from "@usenullish/nullish-db";
import { type Db, DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import { getColumns } from "drizzle-orm";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListArgs,
} from "../../store";
import type { DbRecordsSortField } from "../../_records/records";
import { parseQueryArgs } from "../../_query/helpers";
import { insertEmploymentPosition, listEmploymentPositions } from "../_helpers/employment-position";

type SelectEmploymentPosition = Composites["EmploymentPosition"]["Select"];
type InsertEmploymentPosition = Composites["EmploymentPosition"]["Insert"];

type EmploymentPositionSortField = DbRecordsSortField<Db["Payroll"]["Employments"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionEmploymentPosition
  extends DbUserContext
  implements
    DbCollectionStore<
      SelectEmploymentPosition,
      InsertEmploymentPosition,
      EmploymentPositionSortField
    >
{
  readonly #foreignKeyId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.Employments.EmploymentsSchema)) as [
      EmploymentPositionSortField,
      ...EmploymentPositionSortField[],
    ],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#foreignKeyId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionEmploymentPosition {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<EmploymentPositionSortField>): Promise<
    Result<DbListResult<SelectEmploymentPosition>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Employments.EmploymentsSchema,
        pKey: DbSchema.Payroll.Employments.EmploymentsSchema.id,
      });

      return await this._withAuth<DbListResult<SelectEmploymentPosition>>(async (tx) => {
        const data = await listEmploymentPositions({
          tx,
          organizationId: this.#foreignKeyId,
          ...queryArgs,
        });

        return { data };
      });
    });
  }

  insert({
    values: { employment, position },
  }: {
    values: InsertEmploymentPosition;
  }): Promise<Result<SelectEmploymentPosition>> {
    return tryCatch(async () => {
      return await this._withAuth<SelectEmploymentPosition>(async (tx) => {
        return await insertEmploymentPosition({
          tx,
          values: {
            employment: { ...employment, organizationId: this.#foreignKeyId },
            position,
          },
        });
      });
    });
  }
}
