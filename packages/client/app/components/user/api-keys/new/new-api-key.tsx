import { useActionState } from "react";
import { type Api, ErrorCode } from "@usenullish/nullish-schema/server";
import { ApiError } from "~/lib/api/_api";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewApiKeyAction } from "~/context/form/new-api-key.form";
import { NewApiKeyForm } from "~/components/user/api-keys/new/new-api-key-form";
import { ApiKeyCreated } from "~/components/user/api-keys/new/api-key-created";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useFormAction } from "~/kit/data/form.hooks";

type CreatedApiKey = Api["UserApiKeys"]["Client"]["CreateApiKeyResponse"];

export const NewApiKey = () => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();

  const newApiKeyAction = buildUseNewApiKeyAction();

  const createAction = useFormAction<CreatedApiKey>({
    action: async (args) => {
      const state = await newApiKeyAction(args);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.api_keys.toast.create_success });
      }

      return state;
    },
    errorMsg: i18n.api_keys.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<CreatedApiKey>, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <ApiKeyCreated created={state.result} />;
  }

  const invalidPassword =
    state.name === "error" &&
    state.err instanceof ApiError &&
    state.err.code === ErrorCode.REJECTED;

  return <NewApiKeyForm onAction={onAction} pending={pending} invalidPassword={invalidPassword} />;
};
