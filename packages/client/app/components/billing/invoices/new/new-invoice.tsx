import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate, useRevalidator } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { NewInvoiceForm } from "~/components/billing/invoices/new/new-invoice-form";
import { buildUseNewInvoiceAction } from "~/context/form/new-invoice.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError, useCreateMore } from "~/kit/data/form.hooks";
import { BillingPath } from "~/navigation";
import { nonNullish } from "@usenullish/nullish-common";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type CreatedInvoice = Api["Invoices"]["Client"]["CreateInvoiceResponse"];

export const NewInvoice = ({
  organizationId,
  vatRates,
  vatMethods,
  periods,
  clientSummaries,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
  clientSummaries: Api["ClientSummaries"]["Client"]["ClientSummary"][];
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const { revalidate } = useRevalidator();

  const { createMore, setCreateMore, formKey, created, onCreated } = useCreateMore();

  const createAction = buildUseNewInvoiceAction({ organizationId });

  const createWithToastAction = useActionWithNotifyError<CreatedInvoice>({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name !== "ready") {
        return state;
      }

      const client = clientSummaries.find(
        ({ client: { id } }) => id === state.result.invoice.clientId,
      )?.client;

      const msg = nonNullish(client)
        ? replacePlaceholders(i18n.invoices.toast.created, { "{client}": client.name })
        : i18n.invoices.toast.create_success;

      notifySuccess({ msg });

      if (!createMore) {
        return state;
      }

      await revalidate();
      onCreated({ msg });

      return INIT_FORM_STATE;
    },
    errorMsg: i18n.invoices.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<CreatedInvoice>, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    const {
      result: {
        invoice: { id: invoiceId },
      },
    } = state;
    return (
      <Navigate
        to={BillingPath.create({ organizationId }).to({ path: `/invoices/${invoiceId}` })}
      />
    );
  }

  return (
    <NewInvoiceForm
      key={formKey}
      createMore={createMore}
      onCreateMoreChange={setCreateMore}
      created={created}
      onAction={onAction}
      pending={pending}
      vatRates={vatRates}
      vatMethods={vatMethods}
      periods={periods}
      clientSummaries={clientSummaries}
    />
  );
};
