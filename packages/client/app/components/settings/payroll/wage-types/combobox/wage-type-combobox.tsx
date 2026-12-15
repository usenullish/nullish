import { useState } from "react";
import { isNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/ui/components/combobox";
import { useWageTypeLabel } from "~/kit/data/wage-types.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

type WageTypeSummary = Api["WageTypeSummaries"]["Client"]["WageTypeSummary"];

interface WageTypeUi {
  id: WageTypeSummary["wageType"]["id"];
  label: string;
}

export const WageTypeCombobox = ({
  id,
  name,
  wageTypes,
  defaultWageTypeId,
  disabled = false,
  onWageTypeIdChange,
}: {
  id?: string;
  name: string;
  wageTypes: WageTypeSummary[];
  defaultWageTypeId: Option<WageTypeSummary["wageType"]["id"]>;
  disabled?: boolean;
  onWageTypeIdChange?: (wageTypeId: Option<WageTypeSummary["wageType"]["id"]>) => void;
}) => {
  const { i18n } = useI18n();
  const wageTypeLabel = useWageTypeLabel();

  const items: WageTypeUi[] = wageTypes
    .filter(({ systemPurpose }) => isNullish(systemPurpose))
    .map(({ wageType }) => ({ id: wageType.id, label: wageTypeLabel(wageType) }));

  const [selected, setSelected] = useState<Nullable<WageTypeUi>>(
    items.find(({ id }) => id === defaultWageTypeId) ?? null,
  );

  return (
    <Combobox
      items={items}
      filter={({ label }: WageTypeUi, query: string) =>
        label.toLowerCase().includes(query.trim().toLowerCase())
      }
      name={name}
      disabled={disabled}
      value={selected}
      onValueChange={(wageType: Nullable<WageTypeUi>) => {
        setSelected(wageType);
        onWageTypeIdChange?.(wageType?.id);
      }}
      itemToStringLabel={({ label }: WageTypeUi) => label}
      itemToStringValue={({ id }: WageTypeUi) => id}
      isItemEqualToValue={(item: WageTypeUi, value: WageTypeUi) => item.id === value.id}
    >
      <ComboboxInput
        id={id}
        placeholder={i18n.wages.label.wage_type}
        aria-label={i18n.wages.label.wage_type}
        required
      />

      <ComboboxContent className="min-w-64">
        <ComboboxEmpty>{i18n.wages.text.no_wage_type}</ComboboxEmpty>
        <ComboboxList>
          {(wageType: WageTypeUi) => (
            <ComboboxItem key={wageType.id} value={wageType}>
              {wageType.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
