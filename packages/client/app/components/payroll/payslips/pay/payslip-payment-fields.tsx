import { toLocalDateString } from "@usenullish/nullish-common";
import { useId, useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PayslipPaymentFields = ({
  bankRelations,
}: {
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const validOnId = useId();
  const bankRelationId = useId();
  const [today] = useState(() => toLocalDateString(new Date()));

  const bankRelationItems = [
    { value: null, label: i18n.payslips.label.default_bank_relation },
    ...bankRelations.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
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
  );
};
