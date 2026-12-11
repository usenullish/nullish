import { isNullish } from "@usenullish/nullish-common";
import type { Insurance } from "~/context/form/new-insurance.form";
import { useI18n } from "~/kit/i18n/i18n.context";

export const useInsuranceLabel = (): ((
  insurance: Pick<Insurance, "contribution" | "code">,
) => string) => {
  const { i18n } = useI18n();

  return ({ contribution, code }) =>
    `${i18n.contributions.organization_contribution[contribution]}${isNullish(code) ? "" : ` · ${code}`}`;
};
