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
import { Amount } from "~/components/core/amount";
import { CurrencyFields } from "~/components/core/currency-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const PayPayslipForm = ({
  payslipSummary: { payslip, employee, aggregates },
  bankRelations,
  onAction,
  pending,
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
  onAction: (payload: FormData) => void;
  pending: boolean;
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
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <div className="flex flex-col gap-1">
          <h1 className="text-xs font-medium">
            {replacePlaceholders(i18n.payslips.text.pay_title, {
              "{name}": `${employee.firstName} ${employee.lastName}`,
            })}
          </h1>
          <p className="text-xs text-muted-foreground">
            <Amount amount={aggregates.toPayAmount} currencyCode={payslip.currency} />{" "}
            {i18n.payslips.text.to_pay}
          </p>
        </div>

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

        <CurrencyFields defaultCurrency={payslip.currency} />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.payslips.state.paying : i18n.payslips.action.pay}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
