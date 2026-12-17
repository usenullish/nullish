import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { ServiceContext } from "../../_service/service";
import { EngineError } from "../../errors";
import { getEmployee } from "../_helpers/employees";
import { getSalaryCertificate, issueSalaryCertificate } from "../_helpers/salary-certificates";

type SelectSalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];

export type IssueSalaryCertificateServiceArgs = DbUserContextArgs & {
  salaryCertificateId: SelectSalaryCertificate["id"];
};

class SalaryCertificateNotDraftError extends EngineError {}
class SalaryCertificateWithoutSocialInsuranceNumberError extends EngineError {}

export class IssueSalaryCertificateService extends ServiceContext {
  readonly #salaryCertificateId: SelectSalaryCertificate["id"];

  private constructor({ salaryCertificateId, ...rest }: IssueSalaryCertificateServiceArgs) {
    super(rest);

    this.#salaryCertificateId = salaryCertificateId;
  }

  static create(args: IssueSalaryCertificateServiceArgs): IssueSalaryCertificateService {
    return new this(args);
  }

  issue({
    values: { version },
  }: {
    values: Pick<SelectSalaryCertificate, "version">;
  }): Promise<Result<SelectSalaryCertificate>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => await this.#issue({ tx, version }));
    });
  }

  async #issue({
    tx,
    version,
  }: {
    tx: Tx;
    version: SelectSalaryCertificate["version"];
  }): Promise<SelectSalaryCertificate> {
    // 1. Get the certificate
    const certificate = await getSalaryCertificate({ tx, id: this.#salaryCertificateId });

    // 2. Assert it is a draft
    if (certificate.status !== SalaryCertificateStatus.DRAFT) {
      throw new SalaryCertificateNotDraftError(
        `Salary certificate ${certificate.id} is ${certificate.status} and cannot be issued`,
      );
    }

    // 3. Assert its employee has a social insurance number
    const { socialInsuranceNumber } = await getEmployee({ tx, id: certificate.employeeId });

    if (isNullish(socialInsuranceNumber)) {
      throw new SalaryCertificateWithoutSocialInsuranceNumberError(
        `Salary certificate ${certificate.id} cannot be issued without the social insurance number of its employee`,
      );
    }

    // 4. Issue it, the database checks the rest of the year
    return await issueSalaryCertificate({ tx, id: certificate.id, version });
  }
}
