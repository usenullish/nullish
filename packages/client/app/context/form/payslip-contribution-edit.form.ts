import type { UseActionStateFn } from "~/context/form/form";
import { createTokenSchema } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { readDecimalsFormField } from "~/context/form/_decimals.form";
import { PayslipStatutoryContributionsService } from "~/lib/services/payslip-statutory-contributions.services";
import { PayslipOrganizationContributionsService } from "~/lib/services/payslip-organization-contributions.services";
import { PayslipIndividualContributionsService } from "~/lib/services/payslip-individual-contributions.services";
import { PayslipStatutoryAdminCostsService } from "~/lib/services/payslip-statutory-admin-costs.services";

const FormVersionSchema = z.strictObject({ version: z.coerce.number() });

const FormBaseFieldsSchema = z.strictObject({ base: z.bigint(), ...FormVersionSchema.shape });

const FormPayslipStatutoryContributionEditSchema =
  ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionRequestSchema.extend(
    FormBaseFieldsSchema.shape,
  );

const FormPayslipOrganizationContributionEditSchema =
  ApiSchema.PayslipOrganizationContributions.UpdatePayslipOrganizationContributionRequestSchema.extend(
    FormBaseFieldsSchema.shape,
  );

const FormPayslipStatutoryAdminCostEditSchema =
  ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostRequestSchema.extend(
    FormBaseFieldsSchema.shape,
  );

const FormPayslipIndividualContributionEditSchema =
  ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionRequestSchema.extend({
    amount: z.bigint(),
    ...FormVersionSchema.shape,
  });

const readTokenFormField = ({ formData, key }: { formData: FormData; key: string }) =>
  createTokenSchema({
    decimals: readDecimalsFormField({ formData, key: "decimals" }),
  }).parse(formData.get(key));

const readBaseFormFields = ({ formData }: { formData: FormData }) => ({
  base: readTokenFormField({ formData, key: "base" }),
  version: formData.get("version"),
});

export const buildUsePayslipStatutoryContributionEditAction = ({
  id,
}: {
  id: string;
}): UseActionStateFn => {
  const usePayslipStatutoryContributionEditAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const result = await PayslipStatutoryContributionsService.create().update({
      id,
      values: FormPayslipStatutoryContributionEditSchema.parse(readBaseFormFields({ formData })),
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePayslipStatutoryContributionEditAction;
};

export const buildUsePayslipOrganizationContributionEditAction = ({
  id,
}: {
  id: string;
}): UseActionStateFn => {
  const usePayslipOrganizationContributionEditAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const result = await PayslipOrganizationContributionsService.create().update({
      id,
      values: FormPayslipOrganizationContributionEditSchema.parse(readBaseFormFields({ formData })),
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePayslipOrganizationContributionEditAction;
};

export const buildUsePayslipStatutoryAdminCostEditAction = ({
  id,
}: {
  id: string;
}): UseActionStateFn => {
  const usePayslipStatutoryAdminCostEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await PayslipStatutoryAdminCostsService.create().update({
      id,
      values: FormPayslipStatutoryAdminCostEditSchema.parse(readBaseFormFields({ formData })),
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePayslipStatutoryAdminCostEditAction;
};

export const buildUsePayslipIndividualContributionEditAction = ({
  id,
}: {
  id: string;
}): UseActionStateFn => {
  const usePayslipIndividualContributionEditAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const result = await PayslipIndividualContributionsService.create().updateAmount({
      id,
      values: FormPayslipIndividualContributionEditSchema.parse({
        amount: readTokenFormField({ formData, key: "amount" }),
        version: formData.get("version"),
      }),
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePayslipIndividualContributionEditAction;
};
