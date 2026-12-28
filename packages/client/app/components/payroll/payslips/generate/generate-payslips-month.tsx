import { useActionState, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { isNullish, nonNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewBatchAction } from "~/context/form/new-batch.form";
import { buildUseGeneratePayslipsAction } from "~/context/form/generate-payslips.form";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { BatchMonthFields } from "~/components/payroll/payslips/generate/batch-month-fields";
import { DraftBatchAlert } from "~/components/payroll/payslips/generate/draft-batch-alert";
import { GeneratePayslipsForm } from "~/components/payroll/payslips/generate/generate-payslips-form";
import {
  GeneratePayslipsStep,
  generatePayslipsPath,
  payslipsPath,
} from "~/components/payroll/payslips/generate/generate-payslips-step";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormAction } from "~/kit/data/form.hooks";
import { useNotify } from "~/kit/notifications/notify.hook";

type CreateBatchResponse = Api["Batches"]["Client"]["CreateBatchResponse"];

export const GeneratePayslipsMonth = ({
  organizationId,
  draftBatchSummary,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  draftBatchSummary: Option<Api["BatchSummaries"]["Client"]["BatchSummary"]>;
}) => {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const { notifyError } = useNotify();
  const canWrite = useCanWrite({ organizationId });

  const [searchParams, setSearchParams] = useSearchParams();
  const [defaultYear] = useState(() => searchParams.get("year"));

  const setYear = (year: Nullable<string>) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);

        if (isNullish(year)) {
          params.delete("year");
        } else {
          params.set("year", year);
        }

        return params;
      },
      { replace: true, preventScrollReset: true },
    );

  const newBatchAction = useFormAction<CreateBatchResponse>({
    action: buildUseNewBatchAction({ organizationId }),
    errorMsg: i18n.payslips.toast.batch_error,
  });

  const [, onAction, pending] = useActionState<FormState<CreateBatchResponse>, FormData>(
    async (prevState, formData) => {
      const created = await newBatchAction(prevState, formData);

      if (created.name !== "ready") {
        return created;
      }

      const batchId = created.result.batch.id;

      const drafted = await buildUseGeneratePayslipsAction({ batchId })({
        prevState: INIT_FORM_STATE,
        formData,
      });

      if (drafted.name === "error") {
        notifyError({ msg: i18n.payslips.toast.create_error, detail: drafted.err });
      }

      await navigate(generatePayslipsPath({ organizationId, batchId }), {
        state: drafted.name === "ready" ? drafted.result : undefined,
      });

      return created;
    },
    INIT_FORM_STATE,
  );

  if (!canWrite) {
    return <Navigate to={payslipsPath({ organizationId })} replace />;
  }

  return (
    <GeneratePayslipsStep
      closeTo={payslipsPath({ organizationId })}
      title={i18n.payslips.action.create}
      current="payslips"
      withRates={false}
      intro={i18n.payslips.text.month_title}
      alert={nonNullish(draftBatchSummary) && <DraftBatchAlert batch={draftBatchSummary.batch} />}
    >
      <GeneratePayslipsForm onAction={onAction} pending={pending}>
        <BatchMonthFields defaultYear={defaultYear} onYearChange={setYear} />
      </GeneratePayslipsForm>
    </GeneratePayslipsStep>
  );
};
