import type { FormAction } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";
import { BankMovementsService } from "~/lib/services/bank-movements.services";

type BankMovementId = Api["BankMovements"]["Client"]["BankMovement"]["id"];
type InvoiceId = Api["Invoices"]["Client"]["Invoice"]["id"];
type PayslipId = Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];

export const buildUseReconcileMovementWithInvoiceAction = ({
  bankMovementId,
  invoiceId,
}: {
  bankMovementId: BankMovementId;
  invoiceId: InvoiceId;
}): FormAction => {
  const useReconcileMovementWithInvoiceAction: FormAction = async ({ context }) => {
    const result = await BankMovementsService.create().reconcile({
      bankMovementId,
      reconciliation: { type: "invoice", invoiceId },
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useReconcileMovementWithInvoiceAction;
};

export const buildUseReconcileMovementWithPayslipAction = ({
  bankMovementId,
  payslipId,
}: {
  bankMovementId: BankMovementId;
  payslipId: PayslipId;
}): FormAction => {
  const useReconcileMovementWithPayslipAction: FormAction = async ({ context }) => {
    const result = await BankMovementsService.create().reconcile({
      bankMovementId,
      reconciliation: { type: "payslip", payslipId },
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useReconcileMovementWithPayslipAction;
};

const FormReconcileMovementWithAccountSchema =
  ApiSchema.BankMovementsReconcile.ReconcileBankMovementWithAccountRequestSchema.extend({
    description: emptyStringToNull(z.string().nullable()),
    vatRateId: emptyStringToNull(
      ApiSchema.BankMovementsReconcile.ReconcileBankMovementWithAccountRequestSchema.shape
        .vatRateId,
    ),
  });

export const buildUseReconcileMovementWithAccountAction = ({
  bankMovementId,
}: {
  bankMovementId: BankMovementId;
}): FormAction => {
  const useReconcileMovementWithAccountAction: FormAction = async ({ formData, context }) => {
    const reconciliation = FormReconcileMovementWithAccountSchema.parse({
      type: "account",
      accountId: formData.get("accountId"),
      description: formData.get("description"),
      vatRateId: formData.get("vatRateId"),
    });

    const result = await BankMovementsService.create().reconcile({
      bankMovementId,
      reconciliation,
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useReconcileMovementWithAccountAction;
};

export const buildUseIgnoreMovementAction = ({
  bankMovementId,
}: {
  bankMovementId: BankMovementId;
}): FormAction => {
  const useIgnoreMovementAction: FormAction = async ({ context }) => {
    const result = await BankMovementsService.create().ignore({
      bankMovementId,
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useIgnoreMovementAction;
};
