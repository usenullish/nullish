import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import * as z from "zod";
import { readTextFormField } from "~/context/form/_contact-details.form";

export const FORM_SETTINGS = {
  paymentTermDays: z.coerce.number().nullable(),
};

export const readProfileFormFields = ({ formData }: { formData: FormData }) => ({
  profile: { name: formData.get("name") },
  settings: readSettings({ formData }),
  accounts: readAccounts({ formData }),
});

const readSettings = ({ formData }: { formData: FormData }) => {
  const settings = {
    paymentTermDays: readTextFormField({ formData, key: "paymentTermDays" }),
    vatRateId: readTextFormField({ formData, key: "vatRateId" }),
    bankRelationId: readTextFormField({ formData, key: "bankRelationId" }),
  };

  if (!Object.values(settings).some(nonNullish)) {
    return null;
  }

  const id = readTextFormField({ formData, key: "settings.id" });

  if (isNullish(id)) {
    return settings;
  }

  return { ...settings, id, version: formData.get("settings.version") };
};

const readAccounts = ({ formData }: { formData: FormData }) => {
  const accountId = readTextFormField({ formData, key: "incomeAccount.accountId" });

  if (isNullish(accountId)) {
    return [];
  }

  const account = { accountId, purpose: SystemAccountPurpose.DEFAULT_INCOME };

  const id = readTextFormField({ formData, key: "incomeAccount.id" });

  if (isNullish(id)) {
    return [account];
  }

  return [{ ...account, id, version: formData.get("incomeAccount.version") }];
};
