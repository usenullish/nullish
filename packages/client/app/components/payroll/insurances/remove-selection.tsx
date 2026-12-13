import { useId, useState, type FormEvent } from "react";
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

export const RemoveSelection = ({
  count,
  open,
  onOpenChange,
  onConfirm,
}: {
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (contractId: string) => void;
}) => {
  const insuranceId = useId();
  const [contractId, setContractId] = useState<string | null>(null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (contractId === null) {
      return;
    }

    onConfirm(contractId);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>Remove from</DialogTitle>
              <DialogDescription>
                {count === 1
                  ? "The selected employee is removed from the chosen insurance."
                  : `The ${count} selected employees are removed from the chosen insurance.`}
              </DialogDescription>
            </DialogHeader>

            <Field>
              <FieldLabel htmlFor={insuranceId}>
                Insurance <span aria-hidden="true">*</span>
              </FieldLabel>
              <InsuranceSelect id={insuranceId} value={contractId} onValueChange={setContractId} />
            </Field>

            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              <Button type="submit">Remove</Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
