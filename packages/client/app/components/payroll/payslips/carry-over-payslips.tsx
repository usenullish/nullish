import { useActionState, useId } from "react";
import { useRevalidator } from "react-router";
import { TriangleAlert } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseCarryOverPayslipsAction } from "~/context/form/carry-over-payslips.form";
import { Alert, AlertDescription } from "~/ui/components/alert";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const CarryOverPayslips = ({
  batch,
  payslipIds,
  open,
  onOpenChange,
  onCarriedOver,
}: {
  batch: Api["Batches"]["Client"]["Batch"];
  payslipIds: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"][];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCarriedOver: () => void;
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const { revalidate } = useRevalidator();
  const statusId = useId();

  const carryOverPayslipsAction = buildUseCarryOverPayslipsAction({ batchId: batch.id });

  const carryOverAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await carryOverPayslipsAction(prevState, formData);

      if (state.name === "ready") {
        await revalidate();
        onOpenChange(false);
        onCarriedOver();
      }

      return state;
    },
    errorMsg: i18n.payslips.toast.carry_over_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    carryOverAction,
    INIT_FORM_STATE,
  );

  const statuses = [PayslipStatus.PAID, PayslipStatus.ISSUED].map((value) => ({
    value,
    label: i18n.payslips.status[value],
  }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={buildFormSubmit({ onAction })}>
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>
                {replacePlaceholders(i18n.payslips.text.carry_over_title, {
                  "{month}": formatMonth(batch.startOn),
                })}
              </DialogTitle>
              <DialogDescription>
                {replacePlaceholders(
                  payslipIds.length === 1
                    ? i18n.payslips.text.selected_payslip
                    : i18n.payslips.text.selected_payslips,
                  { "{count}": `${payslipIds.length}` },
                )}
              </DialogDescription>
            </DialogHeader>

            {payslipIds.map((id) => (
              <input key={id} type="hidden" name="payslipIds" value={id} />
            ))}

            <Field>
              <FieldLabel htmlFor={statusId}>{i18n.core.label.status}</FieldLabel>
              <Select items={statuses} name="status" defaultValue={PayslipStatus.PAID} required>
                <SelectTrigger id={statusId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Alert variant="warning">
              <TriangleAlert />
              <AlertDescription>{i18n.payslips.text.carry_over_warning}</AlertDescription>
            </Alert>

            <DialogFooter>
              <DialogClose render={<Button variant="outline" disabled={pending} />}>
                {i18n.core.action.cancel}
              </DialogClose>
              <Button
                type="submit"
                disabled={pending || payslipIds.length > PAY_PAYSLIPS_MAX}
                {...testId(`${testIds.batches.carryOver}-confirm`)}
              >
                {pending ? i18n.payslips.state.carrying_over : i18n.payslips.action.carry_over}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
