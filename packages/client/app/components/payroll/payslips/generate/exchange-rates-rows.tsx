import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { isNullish, type Option } from "@usenullish/nullish-common";
import { EXCHANGE_RATE_DECIMALS } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { Button } from "~/ui/components/button";
import { CurrencyCombobox } from "~/components/core/currency-combobox";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";

interface ExchangeRateRow {
  key: string;
  currency: Option<string>;
}

export const ExchangeRatesRows = () => {
  const { i18n } = useI18n();

  const [rows, setRows] = useState<ExchangeRateRow[]>([]);

  const updateCurrency = ({ key, currency }: ExchangeRateRow) =>
    setRows((previous) => previous.map((row) => (row.key === key ? { key, currency } : row)));

  const removeRow = (key: ExchangeRateRow["key"]) =>
    setRows((previous) => previous.filter((row) => row.key !== key));

  return (
    <div className="flex flex-col gap-4">
      {rows.map((row, index) => (
        <ExchangeRateRowFields
          key={row.key}
          row={row}
          withLabels={index === 0}
          onCurrencyChange={updateCurrency}
          onRemove={removeRow}
        />
      ))}

      <div>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setRows((previous) => [...previous, { key: crypto.randomUUID(), currency: undefined }])
          }
        >
          <Plus />
          {i18n.payslips.action.add_rate}
        </Button>
      </div>
    </div>
  );
};

const ExchangeRateRowFields = ({
  row: { key, currency },
  withLabels,
  onCurrencyChange,
  onRemove,
}: {
  row: ExchangeRateRow;
  withLabels: boolean;
  onCurrencyChange: (row: ExchangeRateRow) => void;
  onRemove: (key: ExchangeRateRow["key"]) => void;
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useAccountingSettings();
  const currencyId = useId();

  const baseCurrency = accountingSettings?.baseCurrency;
  const exchangeRateId = useId();

  return (
    <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-4">
      <Field>
        {withLabels && <FieldLabel htmlFor={currencyId}>{i18n.core.label.currency}</FieldLabel>}
        <CurrencyCombobox
          id={currencyId}
          name="currency"
          value={currency}
          onValueChange={(code) => onCurrencyChange({ key, currency: code ?? undefined })}
          exclude={isNullish(baseCurrency) ? [] : [baseCurrency]}
        />
      </Field>

      <Field>
        {withLabels && (
          <FieldLabel htmlFor={exchangeRateId}>{i18n.core.label.exchange_rate}</FieldLabel>
        )}
        <Input
          id={exchangeRateId}
          name="exchangeRate"
          type="number"
          step={10 ** -EXCHANGE_RATE_DECIMALS}
          min="0"
          className={NO_SPIN_BUTTON_CLASS}
          aria-label={i18n.core.label.exchange_rate}
          required
        />
      </Field>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={i18n.payslips.action.remove_rate}
        onClick={() => onRemove(key)}
      >
        <X />
      </Button>
    </div>
  );
};
