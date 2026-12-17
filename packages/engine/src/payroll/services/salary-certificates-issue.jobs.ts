import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { isArrayAtLeastOne, type Result, tryCatch } from "@usenullish/nullish-common";
import {
  type Jobs as JobsType,
  type TriggerJobs,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { ServiceContext } from "../../_service/service";
import { getOrganization } from "../../core/_helpers/organizations";
import { EngineError } from "../../errors";
import { hasEmployeeWithoutSocialInsuranceNumber } from "../_helpers/employees";

type Organization = Records["Core"]["Organizations"]["Select"];
type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ScheduledJob = JobsType["Common"]["ScheduledJobs"];
type IssueSalaryCertificatesArgs = Services["Payroll"]["IssueSalaryCertificates"]["Args"];

class SalaryCertificatesWithoutSocialInsuranceNumberError extends EngineError {}

export type JobsSalaryCertificatesIssueServiceArgs = DbUserContextArgs & {
  organizationId: Organization["id"];
  jobs: TriggerJobs;
};

export class JobsSalaryCertificatesIssueService extends ServiceContext {
  readonly #organizationId: Organization["id"];
  readonly #jobs: TriggerJobs;
  readonly #userId: UserId;

  private constructor({
    organizationId,
    jobs,
    userId,
    ...rest
  }: JobsSalaryCertificatesIssueServiceArgs) {
    super({ userId, ...rest });

    this.#organizationId = organizationId;
    this.#jobs = jobs;
    this.#userId = userId;
  }

  static create(args: JobsSalaryCertificatesIssueServiceArgs): JobsSalaryCertificatesIssueService {
    return new this(args);
  }

  issue(args: IssueSalaryCertificatesArgs): Promise<Result<ScheduledJob>> {
    return tryCatch(async () => {
      const { year, employeeIds } =
        ServicesSchema.PayrollSchema.IssueSalaryCertificatesArgsSchema.parse(args);

      return await this._withAuth(async (tx): Promise<ScheduledJob> => {
        // 1. Ensure the user has privileges to access the organization
        const organization = await getOrganization({ tx, id: this.#organizationId });

        // 2. Ensure every employee has a social insurance number
        await this.#assertSocialInsuranceNumbers({ tx, organization, employeeIds });

        // 3. Queue the job
        return await this.#jobs.trigger({
          key: TriggeredJobKey.IssueSalaryCertificates,
          payload: {
            organizationId: organization.id,
            userId: this.#userId,
            year,
            employeeIds,
          },
        });
      });
    });
  }

  jobState({
    jobId,
  }: Pick<ScheduledJob, "jobId">): Promise<Result<JobsType["IssueSalaryCertificates"]["State"]>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Ensure the user has privileges to access the organization
        const organization = await getOrganization({ tx, id: this.#organizationId });

        // 2. Ensure the job is one of the organization
        const { organizationId } = await this.#jobs.getPayload<
          JobsType["IssueSalaryCertificates"]["Payload"]
        >({ key: TriggeredJobKey.IssueSalaryCertificates, jobId });

        if (organizationId !== organization.id) {
          throw new Error(`Job ${jobId} does not exist`);
        }

        // 3. Retrieve the job state
        return await this.#jobs.getState({ key: TriggeredJobKey.IssueSalaryCertificates, jobId });
      });
    });
  }

  async #assertSocialInsuranceNumbers({
    tx,
    organization,
    employeeIds,
  }: {
    tx: Tx;
    organization: Organization;
    employeeIds: IssueSalaryCertificatesArgs["employeeIds"];
  }): Promise<void> {
    if (!isArrayAtLeastOne(employeeIds)) {
      return;
    }

    const missing = await hasEmployeeWithoutSocialInsuranceNumber({
      tx,
      organizationId: organization.id,
      employeeIds,
    });

    if (!missing) {
      return;
    }

    throw new SalaryCertificatesWithoutSocialInsuranceNumberError(
      "One or more social insurance numbers are missing",
    );
  }
}
