import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { type Jobs, JobsSchema, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { PayPayslipsWorker } from "./workers/pay-payslips/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";

const PayPayslipsJobPayloadSchema = JobsSchema.PayPayslipsSchema.PayPayslipsPayloadSchema;
const PayPayslipsJobResultSchema = JobsSchema.PayPayslipsSchema.PayPayslipsResultSchema;

@JobFactory
export class PayPayslipsJob extends TriggeredJob<
  typeof PayPayslipsJobPayloadSchema,
  typeof PayPayslipsJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.PayPayslips,
      payloadSchema: PayPayslipsJobPayloadSchema,
      resultSchema: PayPayslipsJobResultSchema,
    });
  }

  static async start({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): Promise<PayPayslipsJob> {
    return new this({ dbUrl });
  }

  protected override async worker({
    payload,
  }: {
    payload: Jobs["PayPayslips"]["Payload"];
  }): Promise<Jobs["PayPayslips"]["Result"]> {
    const result = await withDbContext(async (dbContext) => {
      return await PayPayslipsWorker.create({
        db: dbContext.connection,
        payload,
      }).pay();
    });

    if (result.status === "error") {
      throw result.err;
    }

    return null;
  }
}
