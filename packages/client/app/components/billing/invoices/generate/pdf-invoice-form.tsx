import { useId } from "react";
import { DocumentType } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { PdfTemplateFields } from "~/components/core/pdf-template-fields";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useOptionalBillingSettings } from "~/context/contexts/billing-settings.context";
import { useOptionalInvoiceClientBillingSettings } from "~/context/contexts/invoice.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PdfInvoiceForm = ({
  onAction,
  pending,
  templates,
  contents,
  language,
  bankRelations,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  templates: Api["DocumentTemplates"]["Client"]["GetDocumentTemplatesResponse"]["data"];
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
  language: Api["TemplateContents"]["Client"]["TemplateContent"]["language"];
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const billingSettings = useOptionalBillingSettings();
  const clientBillingSettings = useOptionalInvoiceClientBillingSettings();
  const bankRelationId = useId();

  const bankRelationItems = [
    { value: null, label: i18n.billing.label.no_bank_relation },
    ...bankRelations.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <PdfTemplateFields
          type={DocumentType.INVOICE}
          templates={templates}
          contents={contents}
          language={language}
        />

        <Field>
          <FieldLabel htmlFor={bankRelationId}>{i18n.invoices.label.bank_relation}</FieldLabel>
          <Select
            items={bankRelationItems}
            name="bankRelationId"
            defaultValue={
              clientBillingSettings?.bankRelationId ?? billingSettings?.bankRelationId ?? null
            }
          >
            <SelectTrigger
              id={bankRelationId}
              className="w-full"
              {...testId(testIds.invoices.pdfBankRelation)}
            >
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

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.invoices.state.generating : i18n.invoices.action.print}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
