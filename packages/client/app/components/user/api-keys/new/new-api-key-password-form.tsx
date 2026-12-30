import { startTransition, useActionState, useId, useState, ViewTransition } from "react";
import { nonNullish, type Nullable } from "@usenullish/nullish-common";
import { type Api, ErrorCode } from "@usenullish/nullish-schema/server";
import { ApiError } from "~/lib/api/_api";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewApiKeyAction } from "~/context/form/new-api-key.form";
import { Button } from "~/ui/components/button";
import { DialogFooter } from "~/ui/components/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type CreatedApiKey = Api["UserApiKeys"]["Client"]["CreateApiKeyResponse"];

export const NewApiKeyPasswordForm = ({
  apiKey,
  onCreated,
}: {
  apiKey: FormData;
  onCreated: (created: CreatedApiKey) => void;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess, notifyError } = useNotify();
  const passwordId = useId();

  const [error, setError] = useState<Nullable<string>>(null);

  const newApiKeyAction = buildUseNewApiKeyAction({ apiKey });

  const [, onAction, pending] = useActionState<FormState<CreatedApiKey>, FormData>(
    async (prevState, formData) => {
      startTransition(() => setError(null));

      const state = await newApiKeyAction({ prevState, formData });

      if (state.name === "error") {
        if (state.err instanceof ApiError && state.err.code === ErrorCode.INVALID_PASSWORD) {
          startTransition(() => setError(i18n.auth.error.invalid_password));
          return state;
        }

        notifyError({ msg: i18n.api_keys.toast.create_error, detail: state.err });
        return state;
      }

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.api_keys.toast.create_success });
        startTransition(() => onCreated(state.result));
      }

      return state;
    },
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="grid gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={passwordId}>{i18n.auth.label.password}</FieldLabel>
          <Input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="current-password"
            ignorePasswordManagers={false}
            required
            {...testId(testIds.apiKeys.password)}
          />
        </Field>

        {nonNullish(error) && (
          <ViewTransition>
            <FieldError {...testId(testIds.apiKeys.invalidPassword)}>{error}</FieldError>
          </ViewTransition>
        )}
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={pending} {...testId(testIds.apiKeys.confirm)}>
          {pending ? i18n.api_keys.state.creating : i18n.api_keys.action.create}
        </Button>
      </DialogFooter>
    </form>
  );
};
