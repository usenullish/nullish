import type { Api } from "@usenullish/nullish-schema/server";
import type { UseActionStateFn } from "~/context/form/form";
import { SalaryCertificatesService } from "~/lib/services/salary-certificates.services";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";

type IssueSalaryCertificatesResponse =
  Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"];

export const buildUseIssueSalaryCertificatesAction = ({
  orgId,
  year,
  salaryCertificateIds,
}: ApiOrganizationsWritableArgs &
  Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesBody"]): UseActionStateFn<IssueSalaryCertificatesResponse> => {
  const useIssueSalaryCertificatesAction: UseActionStateFn<
    IssueSalaryCertificatesResponse
  > = async () => {
    const result = await SalaryCertificatesService.create().issueSelected({
      orgId,
      values: { year, salaryCertificateIds },
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useIssueSalaryCertificatesAction;
};
