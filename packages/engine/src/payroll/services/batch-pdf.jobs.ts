import { type Result, tryCatch } from "@usenullish/nullish-common";
import { type Jobs as JobsType, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { JobsBatchService, type JobsBatchServiceArgs } from "./_batch.jobs";

type ScheduledJob = JobsType["Common"]["ScheduledJobs"];

export class JobsBatchPdfService extends JobsBatchService {
  private constructor(args: JobsBatchServiceArgs) {
    super(args);
  }

  static create(args: JobsBatchServiceArgs): JobsBatchPdfService {
    return new this(args);
  }

  generatePdf(
    args: Services["Payroll"]["GeneratePdfPayslips"]["Args"],
  ): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      const payload = ServicesSchema.PayrollSchema.GeneratePdfPayslipsArgsSchema.parse(args);

      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has access to the batch
        const batch = await this._loadBatch({ tx });

        // 2. Queue the job
        return await this._trigger<JobsType["PdfPayslips"]["Payload"]>({
          key: TriggeredJobKey.PdfPayslips,
          batch,
          payload,
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["PdfPayslips"]["State"]>> {
    return this._jobState({ key: TriggeredJobKey.PdfPayslips, jobId });
  }
}
