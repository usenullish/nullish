import { useId, useState } from "react";
import type { Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  SalaryCertificateBox,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import { Checkbox } from "~/ui/components/checkbox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { AccountCombobox } from "~/components/settings/accounts/combobox/account-combobox";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useCertificateBoxLabel } from "~/kit/data/wage-types.hooks";

export const WageTypeFields = ({
  wageType,
}: {
  wageType?: Api["WageTypes"]["Client"]["WageType"];
}) => {
  const { i18n } = useI18n();
  const certificateBoxLabel = useCertificateBoxLabel();

  const codeId = useId();
  const kindId = useId();
  const nameId = useId();
  const accountId = useId();
  const certificateBoxId = useId();
  const inGrossSalaryId = useId();
  const contributionId = useId();
  const recurrenceId = useId();

  const [inGrossSalary, setInGrossSalary] = useState(wageType?.inGrossSalary ?? false);
  const [contributions, setContributions] = useState<WageTypeContribution[]>(
    wageType?.contributions ?? [],
  );

  const toggleContribution = ({
    value,
    checked,
  }: {
    value: WageTypeContribution;
    checked: boolean;
  }) =>
    setContributions((current) =>
      checked ? [...current, value] : current.filter((contribution) => contribution !== value),
    );

  const [recurrences, setRecurrences] = useState<WageRecurrence[]>(
    wageType?.recurrences ?? Object.values(WageRecurrence),
  );

  const toggleRecurrence = ({ value, checked }: { value: WageRecurrence; checked: boolean }) =>
    setRecurrences((current) =>
      checked ? [...current, value] : current.filter((recurrence) => recurrence !== value),
    );

  const names = new Map(Object.entries(i18n.lexicon.payroll.wage_types));

  const kinds = Object.values(WageTypeKind).map((value) => ({
    value,
    label: i18n.wage_types.kind[value],
  }));

  const certificateBoxes: { value: Nullable<SalaryCertificateBox>; label: string }[] = [
    { value: null, label: i18n.wage_types.label.no_certificate_box },
    ...Object.values(SalaryCertificateBox).map((value) => ({
      value,
      label: certificateBoxLabel(value),
    })),
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={codeId}>
            {i18n.core.label.code} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input id={codeId} name="code" defaultValue={wageType?.code} required />
        </Field>

        <Field>
          <FieldLabel htmlFor={kindId}>
            {i18n.wage_types.label.kind} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select items={kinds} name="kind" defaultValue={wageType?.kind} required>
            <SelectTrigger id={kindId} className="w-full">
              <SelectValue placeholder={i18n.wage_types.label.select_kind} />
            </SelectTrigger>
            <SelectContent>
              {kinds.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={nameId}>{i18n.core.label.name}</FieldLabel>
        <Input
          id={nameId}
          name="name"
          defaultValue={wageType?.name ?? undefined}
          placeholder={wageType === undefined ? undefined : names.get(wageType.code)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={accountId}>
          {i18n.wage_types.label.account} <span aria-hidden="true">*</span>
        </FieldLabel>
        <AccountCombobox
          id={accountId}
          name="accountId"
          defaultAccountId={wageType?.accountId}
          postableOnly
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={certificateBoxId}>{i18n.wage_types.label.certificate_box}</FieldLabel>
        <Select
          items={certificateBoxes}
          name="salaryCertificateBox"
          defaultValue={wageType?.salaryCertificateBox ?? null}
        >
          <SelectTrigger id={certificateBoxId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {certificateBoxes.map(({ value, label }) => (
              <SelectItem key={value ?? ""} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="horizontal">
        <Checkbox id={inGrossSalaryId} checked={inGrossSalary} onCheckedChange={setInGrossSalary} />
        <FieldLabel htmlFor={inGrossSalaryId} className="font-normal">
          {i18n.wage_types.label.in_gross_salary}
        </FieldLabel>
        <input type="hidden" name="inGrossSalary" value={String(inGrossSalary)} />
      </Field>

      <FieldSet>
        <FieldLegend variant="label">{i18n.wage_types.label.contributions}</FieldLegend>
        {Object.values(WageTypeContribution).map((value) => (
          <Field key={value} orientation="horizontal">
            <Checkbox
              id={`${contributionId}-${value}`}
              checked={contributions.includes(value)}
              onCheckedChange={(checked) => toggleContribution({ value, checked })}
            />
            <FieldLabel htmlFor={`${contributionId}-${value}`} className="font-normal">
              {i18n.wage_types.contribution_name[value]}
            </FieldLabel>
            {contributions.includes(value) && (
              <input type="hidden" name="contributions" value={value} />
            )}
          </Field>
        ))}
      </FieldSet>

      <FieldSet>
        <FieldLegend variant="label">{i18n.wage_types.label.recurrences}</FieldLegend>
        {Object.values(WageRecurrence).map((value) => (
          <Field key={value} orientation="horizontal">
            <Checkbox
              id={`${recurrenceId}-${value}`}
              checked={recurrences.includes(value)}
              onCheckedChange={(checked) => toggleRecurrence({ value, checked })}
            />
            <FieldLabel htmlFor={`${recurrenceId}-${value}`} className="font-normal">
              {i18n.wages.recurrence[value]}
            </FieldLabel>
            {recurrences.includes(value) && (
              <input type="hidden" name="recurrences" value={value} />
            )}
          </Field>
        ))}
      </FieldSet>
    </>
  );
};
