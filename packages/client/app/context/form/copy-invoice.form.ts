import { toLocalDateString } from "@usenullish/nullish-common";
import { InvoicesService } from "~/lib/services/invoices.services";
import type { FormAction } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import type { ApiWithInvoiceIdArgs } from "~/lib/api/_invoices";

type CopiedInvoice = Api["Invoices"]["Client"]["CopyInvoiceResponse"];

const FormCopyInvoiceSchema = ApiSchema.InvoicesCopy.CopyInvoiceRequestSchema.extend({
  issueOn: z.coerce.date(),
});

export const buildUseCopyInvoiceAction = ({
  invoiceId,
}: ApiWithInvoiceIdArgs): FormAction<CopiedInvoice> => {
  const useCopyInvoiceAction: FormAction<CopiedInvoice> = async ({ formData, context }) => {
    const args = FormCopyInvoiceSchema.parse({
      clientId: formData.get("clientId"),
      issueOn: toLocalDateString(new Date()),
    });

    const result = await InvoicesService.create().copy({
      invoiceId,
      args,
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useCopyInvoiceAction;
};
