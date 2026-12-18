import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { type Result, withoutSpaces } from "@usenullish/nullish-common";
import { OrganizationContactsService } from "~/lib/services/organization-contacts.services";
import { readOrganizationContactFormFields } from "~/context/form/_organization-contact.form";

export const CONTACT_TYPE_PARAM = "type";

interface SubmitOrganizationContactArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

export const buildUseNewOrganizationContactAction = ({
  organizationId,
}: Pick<SubmitOrganizationContactArgs, "organizationId">): UseActionStateFn => {
  const useNewOrganizationContactAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitOrganizationContact({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewOrganizationContactAction;
};

const FormCreateOrganizationContactSchema =
  ApiSchema.OrganizationContacts.CreateOrganizationContactRequestSchema.extend({
    phone: withoutSpaces(
      ApiSchema.OrganizationContacts.CreateOrganizationContactRequestSchema.shape.phone,
    ),
  });

const submitOrganizationContact = async ({
  formData,
  organizationId,
}: SubmitOrganizationContactArgs): Promise<
  Result<Api["OrganizationContacts"]["Client"]["CreateOrganizationContactResponse"]>
> => {
  const contact = FormCreateOrganizationContactSchema.parse(
    readOrganizationContactFormFields({ formData }),
  );

  return await OrganizationContactsService.create().submit({ organizationId, contact });
};
