import type { DbUserContextArgs } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import {
  type Jobs as JobsType,
  type TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { countDraftPayslips, getBatch } from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ScheduledJob = JobsType["Common"]["ScheduledJobs"];

export type JobsBatchIssueServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
  jobs: TriggerJobs;
};

class BatchClosedError extends EngineError {}

class BatchWithoutDraftError extends EngineError {}

export class JobsBatchIssueService extends ServiceContext {
  readonly #batchId: Batch["id"];
  readonly #jobs: TriggerJobs;
  readonly #userId: UserId;

  private constructor({ batchId, jobs, userId, ...rest }: JobsBatchIssueServiceArgs) {
    super({ userId, ...rest });

    this.#batchId = batchId;
    this.#jobs = jobs;
    this.#userId = userId;
  }

  static create(args: JobsBatchIssueServiceArgs): JobsBatchIssueService {
    return new this(args);
  }

  issue(): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has access to the batch and that it is still open
        const batch = await getBatch({ tx, id: this.#batchId });

        if (batch.status === BatchStatus.CLOSED) {
          throw new BatchClosedError(`Batch ${batch.id} is closed`);
        }

        // 2. Ensure there is something to issue
        const drafts = await countDraftPayslips({ tx, batchId: batch.id });

        if (drafts === 0) {
          throw new BatchWithoutDraftError(`Batch ${batch.id} has no draft payslip to issue`);
        }

        // 3. Queue the job
        return await this.#jobs.trigger({
          key: TriggeredJobKey.IssuePayslips,
          payload: {
            batchId: batch.id,
            userId: this.#userId,
          },
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["IssuePayslips"]["State"]>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has access to the batch
        const batch = await getBatch({ tx, id: this.#batchId });

        // 2. Ensure the job is the one of the batch
        const { batchId } = await this.#jobs.getPayload<JobsType["IssuePayslips"]["Payload"]>({
          key: TriggeredJobKey.IssuePayslips,
          jobId,
        });

        if (batchId !== batch.id) {
          throw new Error(`Job ${jobId} does not exist`);
        }

        // 3. Retrieve the job state
        return await this.#jobs.getState<JobsType["IssuePayslips"]["State"]>({
          key: TriggeredJobKey.IssuePayslips,
          jobId,
        });
      });
    });
  }
}
