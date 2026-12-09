import { useId, useState } from "react";
import { type Nullable, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { VatDeclarationBox, VatType } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type VatRate = Api["VatRates"]["Client"]["VatRate"];

export type VatRateDefaults = Pick<VatRate, "code" | "rate" | "startOn">;

export const VatRateFields = ({
  rate,
  defaults,
}: {
  rate?: VatRate;
  defaults?: VatRateDefaults;
}) => {
  const initial = rate ?? defaults;

  const { i18n } = useI18n();
  const codeId = useId();
  const typeId = useId();
  const declarationBoxId = useId();
  const rateId = useId();
  const netRateId = useId();
  const startOnId = useId();
  const endOnId = useId();

  const [type, setType] = useState(rate?.type ?? VatType.NET_RATE_TAX);

  const types = Object.values(VatType).map((value) => ({
    value,
    label: i18n.vat.type[value],
  }));

  const declarationBoxes = Object.values(VatDeclarationBox).map((value) => ({
    value,
    label: `${value} ${i18n.reports.box[value]}`,
  }));

  const netRateTax = type === VatType.NET_RATE_TAX;
  const nonTaxableTurnover = type === VatType.NON_TAXABLE_TURNOVER;

  return (
    <>
      <Field>
        <FieldLabel htmlFor={codeId}>{i18n.core.label.code}</FieldLabel>
        <Input
          id={codeId}
          name="code"
          defaultValue={initial?.code}
          required
          {...testId(testIds.vatRate.code)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={typeId}>{i18n.core.label.type}</FieldLabel>
        <Select
          items={types}
          name="type"
          value={type}
          onValueChange={(value: Nullable<VatType>) => setType(value ?? VatType.NET_RATE_TAX)}
          required
        >
          <SelectTrigger id={typeId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {types.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={rateId}>{i18n.vat.label.rate_percent}</FieldLabel>
          <Input
            id={rateId}
            name="rate"
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            step="0.001"
            defaultValue={initial?.rate}
            required
            {...testId(testIds.vatRate.rate)}
          />
        </Field>

        {netRateTax && (
          <Field>
            <FieldLabel htmlFor={netRateId}>{i18n.vat.label.net_rate_percent}</FieldLabel>
            <Input
              id={netRateId}
              name="netRate"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step="0.001"
              defaultValue={rate?.netRate ?? undefined}
              required
              {...testId(testIds.vatRate.netRate)}
            />
          </Field>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={startOnId}>{i18n.core.label.start_date}</FieldLabel>
          <Input
            id={startOnId}
            name="startOn"
            type="date"
            defaultValue={initial === undefined ? undefined : toLocalDateString(initial.startOn)}
            required
            {...testId(testIds.vatRate.startOn)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={endOnId}>{i18n.core.label.end_date}</FieldLabel>
          <Input
            id={endOnId}
            name="endOn"
            type="date"
            defaultValue={
              rate?.endOn === undefined || rate.endOn === null
                ? undefined
                : toLocalDateString(rate.endOn)
            }
          />
        </Field>
      </div>

      {nonTaxableTurnover && (
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={declarationBoxId}>{i18n.vat.label.declaration_box}</FieldLabel>
            <Select
              items={declarationBoxes}
              name="declarationBox"
              defaultValue={rate?.declarationBox ?? VatDeclarationBox.BOX_220}
              required
            >
              <SelectTrigger id={declarationBoxId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {declarationBoxes.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      )}
    </>
  );
};
