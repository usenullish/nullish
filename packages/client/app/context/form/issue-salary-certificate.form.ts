import type { Api } from "@usenullish/nullish-schema/server";
import type { FormAction } from "~/context/form/form";
import { SalaryCertificatesService } from "~/lib/services/salary-certificates.services";
import type { ApiWithSalaryCertificateIdArgs } from "~/lib/api/_employees";

export const buildUseIssueSalaryCertificateAction = ({
  salaryCertificateId,
  version,
}: ApiWithSalaryCertificateIdArgs &
  Api["SalaryCertificatesIssue"]["Client"]["IssueSalaryCertificateBody"]): FormAction => {
  const useIssueSalaryCertificateAction: FormAction = async () => {
    const result = await SalaryCertificatesService.create().issue({
      salaryCertificateId,
      values: { version },
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useIssueSalaryCertificateAction;
};
