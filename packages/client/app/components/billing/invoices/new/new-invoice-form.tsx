import { useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { Button } from "~/ui/components/button";
import { CreateMore, CreateMoreTitle } from "~/components/core/create-more";
import { Field, FieldGroup } from "~/ui/components/field";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { InvoiceFields } from "~/components/billing/invoices/form/invoice-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NetRateTaxMissing } from "~/components/settings/vat/rates/onboarding/net-rate-tax-missing";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const TAB_CLASS = "h-full flex-none group-data-horizontal/tabs:after:-bottom-px";

export const NewInvoiceForm = ({
  onAction,
  pending,
  vatRates,
  vatMethods,
  periods,
  clientSummaries,
  createMore,
  onCreateMoreChange,
  created,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  createMore: boolean;
  onCreateMoreChange: (checked: boolean) => void;
  created: Option<string>;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
  clientSummaries: Api["ClientSummaries"]["Client"]["ClientSummary"][];
}) => {
  const { i18n } = useI18n();

  const [moreOptions, setMoreOptions] = useState(false);

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <NetRateTaxMissing vatRates={vatRates} vatMethods={vatMethods} />

      <FieldGroup>
        <CreateMoreTitle title={i18n.invoices.action.create} created={created} />

        <Tabs value={moreOptions} onValueChange={(value) => setMoreOptions(value === true)}>
          <TabsList variant="line" className="-ml-1.5 w-full justify-start gap-2 p-0">
            <TabsTrigger value={false} className={TAB_CLASS}>
              {i18n.invoices.label.general}
            </TabsTrigger>
            <TabsTrigger value={true} className={TAB_CLASS} {...testId(testIds.invoices.settings)}>
              {i18n.invoices.label.more_options}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <InvoiceFields
          vatRates={vatRates}
          vatMethods={vatMethods}
          periods={periods}
          clientSummaries={clientSummaries}
          showMain={!moreOptions}
          showMore={moreOptions}
        />

        <Field className="flex-col-reverse">
          <CreateMore checked={createMore} onCheckedChange={onCreateMoreChange} />

          <Button type="submit" disabled={pending} {...testId(testIds.invoices.create)}>
            {pending ? i18n.invoices.state.creating : i18n.invoices.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
