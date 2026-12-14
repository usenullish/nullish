import { startTransition, useId, useState, type FormEvent } from "react";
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
import type { Contract } from "~/context/loaders/contracts";
import { useI18n } from "~/kit/i18n/i18n.context";

export const RemoveSelection = ({
  empty,
  contracts,
  open,
  onOpenChange,
  onConfirm,
}: {
  empty: boolean;
  contracts: Contract[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (contractKey: string) => Promise<boolean>;
}) => {
  const { i18n } = useI18n();
  const insuranceId = useId();
  const [contractKey, setContractKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (contractKey === null) {
      return;
    }

    startTransition(() => setPending(true));

    const confirmed = await onConfirm(contractKey);

    startTransition(() => setPending(false));

    if (confirmed) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(event) => void onSubmit(event)}>
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>{i18n.insurances.text.remove_title}</DialogTitle>
              <DialogDescription>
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
                  contracts={contracts}
                  value={contractKey}
                  onValueChange={setContractKey}
                />
              </Field>
            )}

            <DialogFooter>
              <DialogClose render={<Button variant="outline" disabled={pending} />}>
                {i18n.core.action.cancel}
              </DialogClose>
              <Button type="submit" disabled={empty || pending}>
                {pending ? i18n.insurances.state.removing : i18n.insurances.action.remove}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
