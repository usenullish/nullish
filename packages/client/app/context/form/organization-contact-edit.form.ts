import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { type Result, withoutSpaces } from "@usenullish/nullish-common";
import * as z from "zod";
import { OrganizationContactsService } from "~/lib/services/organization-contacts.services";
import { readOrganizationContactFormFields } from "~/context/form/_organization-contact.form";

interface SubmitOrganizationContactEditArgs {
  formData: FormData;
  contactId: Api["OrganizationContacts"]["Client"]["OrganizationContact"]["id"];
}

export const buildUseOrganizationContactEditAction = ({
  contactId,
}: Pick<SubmitOrganizationContactEditArgs, "contactId">): UseActionStateFn => {
  const useOrganizationContactEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitOrganizationContactEdit({ formData, contactId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useOrganizationContactEditAction;
};

const FormOrganizationContactEditSchema =
  ApiSchema.OrganizationContacts.UpdateOrganizationContactRequestSchema.extend({
    phone: withoutSpaces(
      ApiSchema.OrganizationContacts.UpdateOrganizationContactRequestSchema.shape.phone,
    ),
    version: z.coerce.number(),
  });

const submitOrganizationContactEdit = async ({
  formData,
  contactId,
}: SubmitOrganizationContactEditArgs): Promise<
  Result<Api["OrganizationContacts"]["Client"]["UpdateOrganizationContactResponse"]>
> => {
  const values = FormOrganizationContactEditSchema.parse({
    ...readOrganizationContactFormFields({ formData }),
    version: formData.get("version"),
  });

  return await OrganizationContactsService.create().update({ contactId, values });
};
