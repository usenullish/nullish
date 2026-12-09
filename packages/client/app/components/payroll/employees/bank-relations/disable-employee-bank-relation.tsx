import { useActionState } from "react";
import { useRevalidator } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseDisableEmployeeBankRelationAction } from "~/context/form/employee-bank-relation-edit.form";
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
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const DisableEmployeeBankRelation = ({
  bankRelation: { id, version, name },
  open,
  onOpenChange,
}: {
  bankRelation: Pick<
    Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"],
    "id" | "version" | "name"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const { revalidate } = useRevalidator();

  const disableAction = buildUseDisableEmployeeBankRelationAction({ id, version });

  const disableWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await disableAction(prevState, formData);

      if (state.name === "ready") {
        await revalidate();
        notifySuccess({ msg: i18n.employee_bank_relations.toast.disable_success });
        onOpenChange(false);
      }

      return state;
    },
    errorMsg: i18n.employee_bank_relations.toast.disable_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    disableWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <form onSubmit={buildFormSubmit({ onAction })} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {replacePlaceholders(i18n.employee_bank_relations.text.disable_title, {
                "{name}": name,
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {i18n.employee_bank_relations.text.disable_description}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{i18n.core.action.cancel}</AlertDialogCancel>
            <AlertDialogAction type="submit" disabled={pending}>
              {pending
                ? i18n.employee_bank_relations.state.disabling
                : i18n.employee_bank_relations.action.disable}
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
