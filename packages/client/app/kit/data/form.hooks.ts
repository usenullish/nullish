import { useState } from "react";
import { type Option, tryCatch } from "@usenullish/nullish-common";
import { useNotify } from "~/kit/notifications/notify.hook";
import type { FormState, UseActionStateFn } from "~/context/form/form";
import { useOptionalOrganizationStream } from "~/context/contexts/organization-stream.context";

// TODO: rename useActionWithNotifyError since it also contains the stream to build the context
export const useActionWithNotifyError = <T = undefined>({
  action,
  errorMsg,
}: {
  action: UseActionStateFn<T>;
  errorMsg: string;
}): UseActionStateFn<T> => {
  const { notifyError } = useNotify();
  const stream = useOptionalOrganizationStream();

  return async (prevState, formData) => {
    const result = await tryCatch(async () => {
      return await action(prevState, formData, { streamId: stream?.streamId });
    });

    const state: FormState<T> =
      result.status === "error" ? { name: "error", err: result.err } : result.result;

    if (state.name === "error") {
      notifyError({ msg: errorMsg, detail: state.err });
    }

    return state;
  };
};

export const useCreateMore = () => {
  const [createMore, setCreateMore] = useState(false);
  const [series, setSeries] = useState(0);
  const [created, setCreated] = useState<Option<string>>(undefined);

  const onCreated = ({ msg }: { msg: string }) => {
    setCreated(msg);
    setSeries((current) => current + 1);
  };

  return { createMore, setCreateMore, formKey: series, created, onCreated };
};
