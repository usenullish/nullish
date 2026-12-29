import { InvoicesService } from "~/lib/services/invoices.services";
import type { FormAction } from "~/context/form/form";
import { type Api } from "@usenullish/nullish-schema/server";

interface SubmitInvoiceArgs {
  invoiceId: Api["Invoices"]["Client"]["Invoice"]["id"];
}

export const buildUseVoidInvoiceAction = ({ invoiceId }: SubmitInvoiceArgs): FormAction => {
  const useVoidInvoiceAction: FormAction = async ({ context }) => {
    const result = await InvoicesService.create().void({
      invoiceId,
      args: { validOn: null },
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useVoidInvoiceAction;
};
