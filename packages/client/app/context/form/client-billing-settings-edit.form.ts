import { isNullish, type Option, type Result } from "@usenullish/nullish-common";
import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { readTextFormField } from "~/context/form/_contact-details.form";
import { ClientBillingSettingsService } from "~/lib/services/clients+billing+settings.services";
import type { ApiClientBillingSettingsGetByIdArgs, ApiWithClientIdArgs } from "~/lib/api/_clients";

interface SaveClientBillingSettingsArgs extends ApiWithClientIdArgs {
  settingId: Option<ApiClientBillingSettingsGetByIdArgs["id"]>;
  formData: FormData;
}

const FORM_FIELDS = {
  paymentTermDays: z.coerce.number().nullable(),
};

const FormClientBillingSettingsCreateSchema =
  ApiSchema.ClientBillingSettings.CreateClientBillingSettingRequestSchema.extend(FORM_FIELDS);

const FormClientBillingSettingsEditSchema =
  ApiSchema.ClientBillingSettings.UpdateClientBillingSettingRequestSchema.extend({
    ...FORM_FIELDS,
    version: z.coerce.number(),
  });

export const buildUseClientBillingSettingsEditAction = ({
  clientId,
  settingId,
}: Omit<SaveClientBillingSettingsArgs, "formData">): UseActionStateFn => {
  const useClientBillingSettingsEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await saveClientBillingSettings({ clientId, settingId, formData });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useClientBillingSettingsEditAction;
};

const readClientBillingSettingsFormFields = ({ formData }: { formData: FormData }) => ({
  paymentTermDays: readTextFormField({ formData, key: "paymentTermDays" }),
  vatRateId: readTextFormField({ formData, key: "vatRateId" }),
  bankRelationId: readTextFormField({ formData, key: "bankRelationId" }),
  incomeAccountId: readTextFormField({ formData, key: "incomeAccountId" }),
});

const saveClientBillingSettings = async ({
  clientId,
  settingId,
  formData,
}: SaveClientBillingSettingsArgs): Promise<Result<unknown>> => {
  const fields = readClientBillingSettingsFormFields({ formData });

  if (isNullish(settingId)) {
    return await ClientBillingSettingsService.create().submit({
      clientId,
      values: FormClientBillingSettingsCreateSchema.parse(fields),
    });
  }

  return await ClientBillingSettingsService.create().update({
    id: settingId,
    values: FormClientBillingSettingsEditSchema.parse({
      ...fields,
      version: formData.get("version"),
    }),
  });
};
