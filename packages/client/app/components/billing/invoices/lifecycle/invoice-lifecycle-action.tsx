import { useActionState } from "react";
import { useRevalidator } from "react-router";
import { type FormState, INIT_FORM_STATE, type UseActionStateFn } from "~/context/form/form";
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
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { isNullish } from "@usenullish/nullish-common";
import { testId } from "~/kit/tests/test.utils";
import type { TestId } from "~/kit/tests/test-id";

export const InvoiceLifecycleAction = ({
  label,
  title,
  description,
  action,
  successMsg,
  errorMsg,
  open,
  onOpenChange,
  testId: tid,
}: {
  label: string;
  title: string;
  description: string;
  action: UseActionStateFn;
  successMsg: string;
  errorMsg: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testId?: TestId;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const { revalidate } = useRevalidator();

  const actionWithToast = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await action(prevState, formData);

      if (state.name === "ready") {
        await revalidate();
        onOpenChange(false);
        notifySuccess({ msg: successMsg });
      }

      return state;
    },
    errorMsg,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    actionWithToast,
    INIT_FORM_STATE,
  );

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <form onSubmit={buildFormSubmit({ onAction })} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{i18n.core.action.cancel}</AlertDialogCancel>
            <AlertDialogAction
              type="submit"
              disabled={pending}
              {...testId(isNullish(tid) ? undefined : `${tid}-confirm`)}
            >
              {label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
