import { useActionState, useId, useState } from "react";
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
import { InsuranceSelect } from "~/components/payroll/insurances/insurance-select";
import type { InsuranceWithRates } from "~/context/form/update-insurances.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { type FormState, INIT_FORM_STATE, type UseActionStateFn } from "~/context/form/form";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const RemoveSelection = ({
  empty,
  insurances,
  open,
  onOpenChange,
  action,
  onReady,
}: {
  empty: boolean;
  insurances: InsuranceWithRates[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: UseActionStateFn;
  onReady: (insuranceKey: string) => Promise<void>;
}) => {
  const { i18n } = useI18n();
  const insuranceId = useId();
  const [insuranceKey, setInsuranceKey] = useState<string | null>(null);

  const updateAction = useActionWithNotifyError({
    action,
    errorMsg: i18n.insurances.toast.save_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(async (prevState, formData) => {
    const state = await updateAction(prevState, formData);

    if (state.name === "ready" && insuranceKey !== null) {
      await onReady(insuranceKey);
      onOpenChange(false);
    }

    return state;
  }, INIT_FORM_STATE);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={buildFormSubmit({ onAction })}>
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>{i18n.insurances.text.remove_title}</DialogTitle>
              <DialogDescription {...testId(testIds.insurances.selection)}>
                {empty
                  ? i18n.insurances.text.no_selection
                  : i18n.insurances.text.remove_description}
              </DialogDescription>
            </DialogHeader>

            {!empty && (
              <Field>
                <FieldLabel htmlFor={insuranceId}>
                  {i18n.insurances.label.insurance} <span aria-hidden="true">*</span>
                </FieldLabel>
                <InsuranceSelect
                  id={insuranceId}
                  insurances={insurances}
                  value={insuranceKey}
                  onValueChange={setInsuranceKey}
                />
              </Field>
            )}

            <DialogFooter>
              <DialogClose
                render={<Button variant="outline" disabled={pending} />}
                {...testId(testIds.insurances.cancel)}
              >
                {i18n.core.action.cancel}
              </DialogClose>
              <Button
                type="submit"
                disabled={empty || pending}
                {...testId(`${testIds.insurances.remove}-confirm`)}
              >
                {pending ? i18n.insurances.state.removing : i18n.insurances.action.remove}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
