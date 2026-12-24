import { useSearchParams } from "react-router";
import { notEmptyString } from "@usenullish/nullish-common";
import { CommonSchema } from "@usenullish/nullish-schema/server";
import { useListQueryParams } from "~/context/hooks/list-query.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

const LIST_QUERY_PARAMS: readonly string[] =
  CommonSchema.Query.ListQueryParamsSchema.keyof().options;

export const ListEmpty = ({ label }: { label: string }) => {
  const { i18n } = useI18n();
  const [searchParams] = useSearchParams();
  const { offset = 0 } = useListQueryParams();

  const filtered = [...searchParams].some(
    ([key, value]) => !LIST_QUERY_PARAMS.includes(key) && notEmptyString(value),
  );

  return offset > 0 || filtered ? i18n.core.text.no_results : label;
};
