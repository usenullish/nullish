import { getContact, getOrganization } from "@usenullish/nullish-queries";
import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import {
  type Jobs as JobsType,
  type TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { ServiceContext } from "../../_service/service";
import { EngineError } from "../../errors";

type Organization = Records["Core"]["Organizations"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ScheduledJob = JobsType["Common"]["ScheduledJobs"];
type GeneratePdfSalaryCertificatesArgs =
  Services["Payroll"]["GeneratePdfSalaryCertificates"]["Args"];

class SalaryCertificatesContactWithoutPhoneError extends EngineError {}

export type JobsSalaryCertificatesPdfServiceArgs = DbUserContextArgs & {
  organizationId: Organization["id"];
  jobs: TriggerJobs;
};

export class JobsSalaryCertificatesPdfService extends ServiceContext {
  readonly #organizationId: Organization["id"];
  readonly #jobs: TriggerJobs;
  readonly #userId: UserId;

  private constructor({
    organizationId,
    jobs,
    userId,
    ...rest
  }: JobsSalaryCertificatesPdfServiceArgs) {
    super({ userId, ...rest });

    this.#organizationId = organizationId;
    this.#jobs = jobs;
    this.#userId = userId;
  }

  static create(args: JobsSalaryCertificatesPdfServiceArgs): JobsSalaryCertificatesPdfService {
    return new this(args);
  }

  generatePdf(args: GeneratePdfSalaryCertificatesArgs): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      const { contactId, ...rest } =
        ServicesSchema.PayrollSchema.GeneratePdfSalaryCertificatesArgsSchema.parse(args);

      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has privileges to access the organization
        const organization = await getOrganization({ tx, id: this.#organizationId });

        // 2. Ensure the contact belongs to the organization and has a phone number
        await this.#assertContact({ tx, organization, contactId });

        // 3. Queue the job
        return await this.#jobs.trigger({
          key: TriggeredJobKey.PdfSalaryCertificates,
          payload: {
            organizationId: organization.id,
            userId: this.#userId,
            contactId,
            ...rest,
          },
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["PdfSalaryCertificates"]["State"]>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has privileges to access the organization
        const organization = await getOrganization({ tx, id: this.#organizationId });

        // 2. Ensure the job is one of the organization
        const { organizationId } = await this.#jobs.getPayload<
          JobsType["PdfSalaryCertificates"]["Payload"]
        >({ key: TriggeredJobKey.PdfSalaryCertificates, jobId });

        if (organizationId !== organization.id) {
          throw new Error(`Job ${jobId} does not exist`);
        }

        // 3. Retrieve the job state
        return await this.#jobs.getState({ key: TriggeredJobKey.PdfSalaryCertificates, jobId });
      });
    });
  }

  async #assertContact({
    tx,
    organization,
    contactId,
  }: {
    tx: Tx;
    organization: Organization;
  } & Pick<GeneratePdfSalaryCertificatesArgs, "contactId">): Promise<void> {
    const { phone } = await getContact({ tx, organizationId: organization.id, contactId });

    if (isNullish(phone)) {
      throw new SalaryCertificatesContactWithoutPhoneError("The contact has no phone number");
    }
  }
}
