import { useCallback, useMemo } from "react";
import type { SalaryCertificateBox } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";

export const useCertificateBoxLabel = (): ((box: SalaryCertificateBox) => string) => {
  const { i18n } = useI18n();

  const names = useMemo(() => new Map(Object.entries(i18n.wage_types.certificate_boxes)), [i18n]);

  return useCallback(
    (box) => {
      const name = names.get(`box_${box.replaceAll(".", "_")}`);

      return name === undefined ? box : `${box} · ${name}`;
    },
    [names],
  );
};

export const useWageTypeLabel = (): ((
  wageType: Pick<Api["WageTypes"]["Client"]["WageType"], "code" | "name">,
) => string) => {
  const { i18n } = useI18n();

  const names = useMemo(() => new Map(Object.entries(i18n.lexicon.payroll.wage_types)), [i18n]);

  return useCallback(
    ({ code, name }) => {
      const label = name ?? names.get(code);

      return label === undefined ? code : `${code} · ${label}`;
    },
    [names],
  );
};

export const useWageTypeName = (): ((
  wageType: Pick<Api["WageTypes"]["Client"]["WageType"], "code" | "name">,
) => string) => {
  const { i18n } = useI18n();

  const names = useMemo(() => new Map(Object.entries(i18n.lexicon.payroll.wage_types)), [i18n]);

  return useCallback(({ code, name }) => name ?? names.get(code) ?? code, [names]);
};
