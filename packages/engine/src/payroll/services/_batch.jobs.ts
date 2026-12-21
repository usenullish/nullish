import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import type {
  Jobs as JobsType,
  TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getBatch } from "../_helpers/batches";

type Batch = Records["Payroll"]["Batches"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ScheduledJob = JobsType["Common"]["ScheduledJobs"];
type BatchPayload = { batchId: Batch["id"]; userId: UserId };

export type JobsBatchServiceArgs = DbUserContextArgs & {
  batchId: Batch["id"];
  jobs: TriggerJobs;
};

class BatchNotDraftError extends EngineError {}
class BatchNotIssuedError extends EngineError {}

export abstract class JobsBatchService extends ServiceContext {
  readonly #batchId: Batch["id"];
  readonly #jobs: TriggerJobs;
  readonly #userId: UserId;

  protected constructor({ batchId, jobs, userId, ...rest }: JobsBatchServiceArgs) {
    super({ userId, ...rest });

    this.#batchId = batchId;
    this.#jobs = jobs;
    this.#userId = userId;
  }

  protected async _loadBatch({ tx }: { tx: Tx }): Promise<Batch> {
    return await getBatch({ tx, id: this.#batchId });
  }

  protected async _loadDraftBatch({ tx }: { tx: Tx }): Promise<Batch> {
    const batch = await getBatch({ tx, id: this.#batchId });

    if (batch.status !== BatchStatus.DRAFT) {
      throw new BatchNotDraftError(`Batch ${batch.id} is ${batch.status}`);
    }

    return batch;
  }

  protected async _loadIssuedBatch({ tx }: { tx: Tx }): Promise<Batch> {
    const batch = await getBatch({ tx, id: this.#batchId });

    if (batch.status !== BatchStatus.ISSUED) {
      throw new BatchNotIssuedError(`Batch ${batch.id} is ${batch.status}`);
    }

    return batch;
  }

  protected async _trigger<P extends BatchPayload>({
    key,
    batch,
    payload,
  }: {
    key: TriggeredJobKey;
    batch: Batch;
    payload: Omit<P, keyof BatchPayload>;
  }): Promise<ScheduledJob> {
    return await this.#jobs.trigger({
      key,
      payload: { ...payload, batchId: batch.id, userId: this.#userId },
    });
  }

  protected _jobState<S>({
    key,
    jobId,
  }: {
    key: TriggeredJobKey;
    jobId: ScheduledJob["jobId"];
  }): Promise<Result<S>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has access to the batch
        const batch = await getBatch({ tx, id: this.#batchId });

        // 2. Ensure the job is the one of the batch
        const { batchId } = await this.#jobs.getPayload<BatchPayload>({ key, jobId });

        if (batchId !== batch.id) {
          throw new Error(`Job ${jobId} does not exist`);
        }

        // 3. Retrieve the job state
        return await this.#jobs.getState<S>({ key, jobId });
      });
    });
  }
}
