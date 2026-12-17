import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { type Jobs, JobsSchema, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { IssueSalaryCertificatesWorker } from "./workers/issue-salary-certificates/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";

const IssueSalaryCertificatesJobPayloadSchema =
  JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesPayloadSchema;
const IssueSalaryCertificatesJobResultSchema =
  JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesResultSchema;

@JobFactory
export class IssueSalaryCertificatesJob extends TriggeredJob<
  typeof IssueSalaryCertificatesJobPayloadSchema,
  typeof IssueSalaryCertificatesJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.IssueSalaryCertificates,
      payloadSchema: IssueSalaryCertificatesJobPayloadSchema,
      resultSchema: IssueSalaryCertificatesJobResultSchema,
    });
  }

  static async start({
    dbUrl,
  }: {
    dbUrl: Common["PostgresUrl"];
  }): Promise<IssueSalaryCertificatesJob> {
    return new this({ dbUrl });
  }

  protected override async worker({
    payload,
  }: {
    payload: Jobs["IssueSalaryCertificates"]["Payload"];
  }): Promise<Jobs["IssueSalaryCertificates"]["Result"]> {
    const result = await withDbContext(async (dbContext) => {
      return await IssueSalaryCertificatesWorker.create({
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
