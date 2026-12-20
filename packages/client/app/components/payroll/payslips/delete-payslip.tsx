import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { PayslipsService } from "~/lib/services/payslips.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DeletePayslip = ({
  payslip,
  open,
  onOpenChange,
}: {
  payslip: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => PayslipsService.create().delete({ payslipId: payslip.id })}
      texts={{
        title: i18n.payslips.text.delete_payslip_title,
        description: i18n.payslips.text.delete_payslip_description,
        success: i18n.payslips.toast.delete_payslip_success,
        error: i18n.payslips.toast.delete_payslip_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
      testId={`${testIds.payslips.delete}-confirm`}
    />
  );
};
