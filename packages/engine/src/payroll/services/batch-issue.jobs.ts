import { type Result, tryCatch } from "@usenullish/nullish-common";
import { type Jobs as JobsType, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import { EngineError } from "../../errors";
import { countDraftPayslips } from "../_helpers/batches";
import { JobsBatchService, type JobsBatchServiceArgs } from "./_batch.jobs";

type ScheduledJob = JobsType["Common"]["ScheduledJobs"];

class BatchWithoutDraftError extends EngineError {}

export class JobsBatchIssueService extends JobsBatchService {
  private constructor(args: JobsBatchServiceArgs) {
    super(args);
  }

  static create(args: JobsBatchServiceArgs): JobsBatchIssueService {
    return new this(args);
  }

  issue(): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has access to the batch and that it is still open
        const batch = await this._loadDraftBatch({ tx });

        // 2. Ensure there is something to issue
        const drafts = await countDraftPayslips({ tx, batchId: batch.id });

        if (drafts === 0) {
          throw new BatchWithoutDraftError(`Batch ${batch.id} has no draft payslip to issue`);
        }

        // 3. Queue the job
        return await this._trigger<JobsType["IssuePayslips"]["Payload"]>({
          key: TriggeredJobKey.IssuePayslips,
          batch,
          payload: {},
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["IssuePayslips"]["State"]>> {
    return this._jobState({ key: TriggeredJobKey.IssuePayslips, jobId });
  }
}
