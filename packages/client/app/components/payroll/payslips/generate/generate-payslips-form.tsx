import { useState } from "react";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { BatchMonthFields } from "~/components/payroll/payslips/generate/batch-month-fields";
import { ExchangeRatesRows } from "~/components/payroll/payslips/generate/exchange-rates-rows";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";

const TAB_CLASS = "h-full flex-none group-data-horizontal/tabs:after:-bottom-px";

export const GeneratePayslipsForm = ({
  onAction,
  pending,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
}) => {
  const { i18n } = useI18n();

  const [exchangeRates, setExchangeRates] = useState(false);

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.payslips.action.create}</h1>

        <Tabs value={exchangeRates} onValueChange={(value) => setExchangeRates(value === true)}>
          <TabsList variant="line" className="-ml-1.5 w-full justify-start gap-2 p-0">
            <TabsTrigger value={false} className={TAB_CLASS}>
              {i18n.payslips.label.general}
            </TabsTrigger>
            <TabsTrigger value={true} className={TAB_CLASS}>
              {i18n.contributions.label.more_options}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div hidden={exchangeRates}>
          <BatchMonthFields />
        </div>

        <div hidden={!exchangeRates}>
          <ExchangeRatesRows />
        </div>

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.payslips.state.creating : i18n.payslips.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
