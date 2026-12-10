import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { type Jobs, JobsSchema, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { DraftPayslipsWorker } from "./workers/draft-payslips/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";

const DraftPayslipsJobPayloadSchema = JobsSchema.DraftPayslipsSchema.DraftPayslipsPayloadSchema;
const DraftPayslipsJobResultSchema = JobsSchema.DraftPayslipsSchema.DraftPayslipsResultSchema;

@JobFactory
export class DraftPayslipsJob extends TriggeredJob<
  typeof DraftPayslipsJobPayloadSchema,
  typeof DraftPayslipsJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.DraftPayslips,
      payloadSchema: DraftPayslipsJobPayloadSchema,
      resultSchema: DraftPayslipsJobResultSchema,
    });
  }

  static async start({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): Promise<DraftPayslipsJob> {
    return new this({ dbUrl });
  }

  protected override async worker({
    payload,
  }: {
    payload: Jobs["DraftPayslips"]["Payload"];
  }): Promise<Jobs["DraftPayslips"]["Result"]> {
    const result = await withDbContext(async (dbContext) => {
      return await DraftPayslipsWorker.create({
        db: dbContext.connection,
        payload,
      }).draft();
    });

    if (result.status === "error") {
      throw result.err;
    }

    return null;
  }
}
