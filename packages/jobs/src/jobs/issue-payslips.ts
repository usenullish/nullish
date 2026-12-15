import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { type Jobs, JobsSchema, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { IssuePayslipsWorker } from "./workers/issue-payslips/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";

const IssuePayslipsJobPayloadSchema = JobsSchema.IssuePayslipsSchema.IssuePayslipsPayloadSchema;
const IssuePayslipsJobResultSchema = JobsSchema.IssuePayslipsSchema.IssuePayslipsResultSchema;

@JobFactory
export class IssuePayslipsJob extends TriggeredJob<
  typeof IssuePayslipsJobPayloadSchema,
  typeof IssuePayslipsJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.IssuePayslips,
      payloadSchema: IssuePayslipsJobPayloadSchema,
      resultSchema: IssuePayslipsJobResultSchema,
    });
  }

  static async start({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): Promise<IssuePayslipsJob> {
    return new this({ dbUrl });
  }

  protected override async worker({
    payload,
  }: {
    payload: Jobs["IssuePayslips"]["Payload"];
  }): Promise<Jobs["IssuePayslips"]["Result"]> {
    const result = await withDbContext(async (dbContext) => {
      return await IssuePayslipsWorker.create({
        db: dbContext.connection,
        payload,
      }).issue();
    });

    if (result.status === "error") {
      throw result.err;
    }

    return null;
  }
}
