import { useState } from "react";
import { nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { NewApiKeyForm } from "~/components/user/api-keys/new/new-api-key-form";
import { NewApiKeyPasswordForm } from "~/components/user/api-keys/new/new-api-key-password-form";
import { ApiKeyCreated } from "~/components/user/api-keys/new/api-key-created";
import { useI18n } from "~/kit/i18n/i18n.context";

type CreatedApiKey = Api["UserApiKeys"]["Client"]["CreateApiKeyResponse"];

export const NewApiKey = () => {
  const { i18n } = useI18n();

  const [open, setOpen] = useState(false);
  const [apiKey, setApiKey] = useState<Option<FormData>>(undefined);
  const [created, setCreated] = useState<Option<CreatedApiKey>>(undefined);

  if (nonNullish(created)) {
    return <ApiKeyCreated created={created} />;
  }

  const confirm = (formData: FormData) => {
    setApiKey(formData);
    setOpen(true);
  };

  return (
    <>
      <NewApiKeyForm onAction={confirm} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{i18n.api_keys.text.create_title}</DialogTitle>
            <DialogDescription>{i18n.api_keys.text.password_description}</DialogDescription>
          </DialogHeader>

          {nonNullish(apiKey) && <NewApiKeyPasswordForm apiKey={apiKey} onCreated={setCreated} />}
        </DialogContent>
      </Dialog>
    </>
  );
};
