import { useActionState, useId } from "react";
import { useNavigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseCopyInvoiceAction } from "~/context/form/copy-invoice.form";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { ClientCombobox } from "~/components/billing/clients/combobox/client-combobox";
import { useOrganization } from "~/context/contexts/organization.context";
import { BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type CopiedInvoice = Api["Invoices"]["Client"]["CopyInvoiceResponse"];

export const CopyInvoice = ({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Pick<Api["Invoices"]["Client"]["Invoice"], "id" | "clientId">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const { id: organizationId } = useOrganization();
  const navigate = useNavigate();
  const clientId = useId();

  const copyInvoiceAction = buildUseCopyInvoiceAction({ invoiceId: invoice.id });

  const copyAction = useActionWithNotifyError<CopiedInvoice>({
    action: async (prevState, formData) => {
      const state = await copyInvoiceAction(prevState, formData);

      if (state.name === "ready") {
        onOpenChange(false);
        notifySuccess({ msg: i18n.invoices.toast.create_success });

        await navigate(
          BillingPath.create({ organizationId }).to({
            path: `/invoices/${state.result.invoice.id}`,
          }),
        );
      }

      return state;
    },
    errorMsg: i18n.invoices.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState<CopiedInvoice>, FormData>(
    copyAction,
    INIT_FORM_STATE,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={buildFormSubmit({ onAction })}>
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>{i18n.invoices.text.copy_title}</DialogTitle>
              <DialogDescription>{i18n.invoices.text.copy_description}</DialogDescription>
            </DialogHeader>

            <Field>
              <FieldLabel htmlFor={clientId}>
                {i18n.invoices.label.client} <span aria-hidden="true">*</span>
              </FieldLabel>
              <ClientCombobox id={clientId} name="clientId" defaultClientId={invoice.clientId} />
            </Field>

            <DialogFooter>
              <Button
                type="submit"
                disabled={pending}
                {...testId(`${testIds.invoices.copy}-confirm`)}
              >
                {pending ? i18n.invoices.state.creating : i18n.core.action.copy}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
