import { useActionState } from "react";
import { useRevalidator } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseIssueSalaryCertificateAction } from "~/context/form/issue-salary-certificate.form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/ui/components/alert-dialog";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const IssueSalaryCertificate = ({
  certificate: { id, version, year },
  open,
  onOpenChange,
}: {
  certificate: Pick<
    Api["SalaryCertificateSummaries"]["Client"]["SalaryCertificateSummary"]["certificate"],
    "id" | "version" | "year"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();

  const issueAction = buildUseIssueSalaryCertificateAction({ salaryCertificateId: id, version });

  const issueWithRevalidateAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await issueAction(prevState, formData);

      if (state.name === "ready") {
        await revalidate();
        onOpenChange(false);
      }

      return state;
    },
    errorMsg: i18n.salary_certificates.toast.issue_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    issueWithRevalidateAction,
    INIT_FORM_STATE,
  );

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <form onSubmit={buildFormSubmit({ onAction })} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {replacePlaceholders(i18n.salary_certificates.text.issue_title, {
                "{year}": `${year}`,
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {replacePlaceholders(i18n.salary_certificates.text.issue_description, {
                "{year}": `${year}`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{i18n.core.action.cancel}</AlertDialogCancel>
            <AlertDialogAction
              type="submit"
              disabled={pending}
              {...testId(`${testIds.salaryCertificates.issue}-confirm`)}
            >
              {pending
                ? i18n.salary_certificates.state.issuing
                : i18n.salary_certificates.action.issue}
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
