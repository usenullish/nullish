import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { InvoiceLineType } from "@usenullish/nullish-schema/db";
import { useI18n } from "~/kit/i18n/i18n.context";

export const LinesFilters = () => {
  const { i18n } = useI18n();

  return (
    <ListFilters>
      <FilterSelect
        name="type"
        label={i18n.core.label.type}
        options={Object.values(InvoiceLineType).map((value) => ({
          value,
          label: i18n.lines.type[value],
        }))}
      />
    </ListFilters>
  );
};
