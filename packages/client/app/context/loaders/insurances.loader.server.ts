import type { LoaderFunctionArgs } from "react-router";
import { firstDayOfYear } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { InsuranceSummariesServer } from "~/context/server/insurance-summaries.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";

const VALID_ON_KEY =
  ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema.keyof().enum.validOn;

const findValidOn = ({ request }: { request: Request }): Date => {
  const { data } = ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema.shape[
    VALID_ON_KEY
  ].safeParse(new URL(request.url).searchParams.get(VALID_ON_KEY) ?? undefined);

  return data ?? firstDayOfYear(new Date());
};

export const loadInsurances = async (args: LoaderFunctionArgs) => {
  const validOn = findValidOn(args);

  const [summaries, rates] = await Promise.all([
    InsuranceSummariesServer.create().listInsuranceSummaries({ args, validOn }),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  return { summaries, rates, validOn };
};
