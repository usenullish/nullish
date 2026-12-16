import { toLocalDateString } from "@usenullish/nullish-common";
import { useId, useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const PayPayslipForm = ({
  bankRelations,
  onAction,
  pending,
}: {
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
  onAction: (payload: FormData) => void;
  pending: boolean;
}) => {
  const { i18n } = useI18n();
  const validOnId = useId();
  const bankRelationId = useId();
  const [today] = useState(() => toLocalDateString(new Date()));

  const bankRelationItems = [
    { value: null, label: i18n.payslips.label.no_bank_relation },
    ...bankRelations.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.payslips.text.pay_title}</h1>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={validOnId}>{i18n.core.label.date}</FieldLabel>
            <Input id={validOnId} name="validOn" type="date" defaultValue={today} />
          </Field>

          <Field>
            <FieldLabel htmlFor={bankRelationId}>{i18n.payslips.label.bank_relation}</FieldLabel>
            <Select items={bankRelationItems} name="bankRelationId" defaultValue={null}>
              <SelectTrigger id={bankRelationId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {bankRelationItems.map(({ value, label }) => (
                  <SelectItem key={value ?? ""} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.payslips.state.paying : i18n.payslips.action.pay}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
