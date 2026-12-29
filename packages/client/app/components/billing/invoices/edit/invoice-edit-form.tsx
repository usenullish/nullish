import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { VersionInput } from "~/components/core/version-input";
import { InvoiceFields } from "~/components/billing/invoices/form/invoice-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const InvoiceEditForm = ({
  onAction,
  pending,
  invoice,
  vatRates,
  vatMethods,
  periods,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  invoice: Api["InvoiceSummaries"]["Client"]["InvoiceSummary"]["invoice"];
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <VersionInput version={invoice.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.invoices.text.edit_title}</h1>

        <InvoiceFields
          invoice={invoice}
          vatRates={vatRates}
          vatMethods={vatMethods}
          periods={periods}
        />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.invoices.save)}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
