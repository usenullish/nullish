import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { Amount } from "~/components/core/amount";
import { CurrencyFields } from "~/components/core/currency-fields";
import { PayslipPaymentFields } from "~/components/payroll/payslips/pay/payslip-payment-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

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

        <PayslipPaymentFields bankRelations={bankRelations} />

        <CurrencyFields defaultCurrency={payslip.currency} />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.payslips.submitPay)}>
            {pending ? i18n.payslips.state.paying : i18n.payslips.action.pay}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
