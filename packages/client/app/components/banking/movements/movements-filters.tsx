import { BankMovementStatus } from "@usenullish/nullish-schema/db";
import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { useI18n } from "~/kit/i18n/i18n.context";

export const MovementsFilters = () => {
  const { i18n } = useI18n();

  return (
    <ListFilters>
      <FilterSelect
        name="status"
        label={i18n.core.label.status}
        options={Object.values(BankMovementStatus).map((value) => ({
          value,
          label: i18n.bank_movements.status[value],
        }))}
      />
      <FilterDate name="bookedOnFrom" label={i18n.bank_movements.label.booked_from} />
      <FilterDate name="bookedOnTo" label={i18n.bank_movements.label.booked_to} />
    </ListFilters>
  );
};
