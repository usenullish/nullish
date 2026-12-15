import { startTransition, useState } from "react";
import { useRevalidator } from "react-router";
import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import { InsuranceAction } from "@usenullish/nullish-schema/services";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { InsurancesService } from "~/lib/services/insurances+update.services";
import { type InsuranceWithRates, isSameInsurance } from "~/context/form/update-insurances.form";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type UpdateInsurancesBody = Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];

interface InsuredArgs {
  employmentId: string;
  insuranceKey: string;
}

const insuredKey = ({ employmentId, insuranceKey }: InsuredArgs) =>
  `${employmentId}|${insuranceKey}`;

const employmentContributionIdsFromSummaries = ({
  summaries,
  insurances,
}: {
  summaries: InsuranceSummary[];
  insurances: InsuranceWithRates[];
}): Map<string, InsuranceSummary["contributions"][number]["id"]> =>
  new Map(
    summaries.flatMap(({ employment, contributions }) =>
      insurances.flatMap((insurance) =>
        contributions
          .filter((contribution) => isSameInsurance({ contribution, insurance }))
          .map(
            ({ id }) =>
              [
                insuredKey({ employmentId: employment.id, insuranceKey: insurance.key }),
                id,
              ] as const,
          ),
      ),
    ),
  );

export const useInsuranceEdits = ({
  summaries,
  insurances,
}: {
  summaries: InsuranceSummary[];
  insurances: InsuranceWithRates[];
}) => {
  const { i18n } = useI18n();
  const { notifyError } = useNotify();
  const { revalidate } = useRevalidator();

  const saved = employmentContributionIdsFromSummaries({ summaries, insurances });
  const [edits, setEdits] = useState(() => new Map<string, boolean>());
  const [pending, setPending] = useState(false);

  const isChecked = (args: InsuredArgs) => {
    const key = insuredKey(args);
    return edits.get(key) ?? saved.has(key);
  };

  const isChanged = (args: InsuredArgs) => isChecked(args) !== saved.has(insuredKey(args));

  const toggle = (args: InsuredArgs) =>
    setEdits((current) => {
      const key = insuredKey(args);
      return new Map(current).set(key, !(current.get(key) ?? saved.has(key)));
    });

  const forget = ({
    employmentIds,
    insuranceKey,
  }: {
    employmentIds: string[];
    insuranceKey: string;
  }) =>
    setEdits((current) => {
      const next = new Map(current);
      for (const employmentId of employmentIds) {
        next.delete(insuredKey({ employmentId, insuranceKey }));
      }
      return next;
    });

  const discard = () => setEdits(new Map());

  const toInsure = [...edits]
    .filter(([key, checked]) => checked && !saved.has(key))
    .map(([key]) => key);
  const toRemove = [...saved.entries()].filter(([key]) => edits.get(key) === false);

  const changes = toInsure.length + toRemove.length;

  // TODO: review pattern
  const update = async (values: UpdateInsurancesBody["insurances"]): Promise<boolean> => {
    if (!isArrayAtLeastOne(values)) {
      return true;
    }

    const result = await InsurancesService.create().update({ values: { insurances: values } });

    if (result.status === "error") {
      notifyError({ msg: i18n.insurances.toast.save_error, detail: result.err });
      return false;
    }

    return true;
  };

  const save = async () => {
    const values: UpdateInsurancesBody["insurances"] = [
      ...summaries.flatMap(({ employment }) =>
        insurances
          .filter(({ key }) =>
            toInsure.includes(insuredKey({ employmentId: employment.id, insuranceKey: key })),
          )
          .map(({ rateId }) => ({
            action: InsuranceAction.INSURE as const,
            employmentId: employment.id,
            organizationContributionRateId: rateId,
          })),
      ),
      ...toRemove.map(([, employmentContributionId]) => ({
        action: InsuranceAction.REMOVE as const,
        employmentContributionId,
      })),
    ];

    startTransition(() => setPending(true));

    if (await update(values)) {
      await revalidate();
    }

    startTransition(() => setPending(false));
  };

  return { isChecked, isChanged, toggle, forget, discard, save, changes, pending };
};
