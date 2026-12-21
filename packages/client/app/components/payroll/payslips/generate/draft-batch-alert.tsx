import { ViewTransition } from "react";
import { TriangleAlert } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Alert, AlertDescription } from "~/ui/components/alert";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DraftBatchAlert = ({
  batch: { startOn },
}: Pick<Api["BatchSummaries"]["Client"]["BatchSummary"], "batch">) => {
  const { i18n } = useI18n();

  return (
    <ViewTransition>
      <Alert variant="warning" className="mb-2" {...testId(testIds.batches.draftAlert)}>
        <TriangleAlert />
        <AlertDescription>
          {replacePlaceholders(i18n.payslips.text.still_draft, {
            "{year}": `${startOn.getUTCFullYear()}`,
          })}
        </AlertDescription>
      </Alert>
    </ViewTransition>
  );
};
