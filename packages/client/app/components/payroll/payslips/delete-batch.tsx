import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { BatchesService } from "~/lib/services/batches.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DeleteBatch = ({
  batch,
  open,
  onOpenChange,
}: {
  batch: Api["Batches"]["Client"]["Batch"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();

  return (
    <DeleteRecord
      delete={() => BatchesService.create().delete({ batchId: batch.id })}
      texts={{
        title: replacePlaceholders(i18n.payslips.text.delete_title, {
          "{month}": formatMonth(batch.startOn),
        }),
        description: i18n.payslips.text.delete_description,
        success: i18n.payslips.toast.delete_success,
        error: i18n.payslips.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
      testId={`${testIds.batches.delete}-confirm`}
    />
  );
};
