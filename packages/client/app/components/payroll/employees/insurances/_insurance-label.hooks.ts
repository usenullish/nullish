import { isNullish } from "@usenullish/nullish-common";
import type { Insurance } from "~/lib/utils/insurances";
import { useI18n } from "~/kit/i18n/i18n.context";

export const useInsuranceLabel = (): ((insurance: Insurance) => string) => {
  const { i18n } = useI18n();

  return ({ contribution, code }) =>
    `${i18n.contributions.organization_contribution[contribution]}${isNullish(code) ? "" : ` · ${code}`}`;
};
