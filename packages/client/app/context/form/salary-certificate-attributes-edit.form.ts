import * as z from "zod";
import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { SalaryCertificateAttributesService } from "~/lib/services/salary-certificate-attributes.services";
import type { ApiSalaryCertificateAttributesGetByIdArgs } from "~/lib/api/_employees";
import { readTextFormField } from "~/context/form/_contact-details.form";

const readSingleLineFormField = ({ formData, key }: { formData: FormData; key: string }) =>
  readTextFormField({ formData, key })?.replace(/\s*[\r\n]+\s*/g, " ") ?? null;

const FormSalaryCertificateAttributesEditSchema =
  ApiSchema.SalaryCertificateAttributes.UpdateSalaryCertificateAttributesRequestSchema.extend({
    version: z.coerce.number(),
  });

export const buildUseSalaryCertificateAttributesEditAction = ({
  id,
}: ApiSalaryCertificateAttributesGetByIdArgs): UseActionStateFn => {
  const useSalaryCertificateAttributesEditAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const values = FormSalaryCertificateAttributesEditSchema.parse({
      markers: formData.getAll("markers"),
      otherBenefits: readSingleLineFormField({ formData, key: "otherBenefits" }),
      remarks: readSingleLineFormField({ formData, key: "remarks" }),
      version: formData.get("version"),
    });

    const result = await SalaryCertificateAttributesService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useSalaryCertificateAttributesEditAction;
};
