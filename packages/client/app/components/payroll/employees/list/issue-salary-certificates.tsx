import { startTransition, useId, useState } from "react";
import type { Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];

export interface DraftSalaryCertificate {
  employee: EmployeeSummary["employee"];
  certificate: EmployeeSummary["certificates"][number];
}

export const IssueSalaryCertificates = ({
  drafts,
  open,
  onOpenChange,
}: {
  drafts: DraftSalaryCertificate[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  const yearId = useId();

  const years = [...new Set(drafts.map(({ certificate: { year } }) => `${year}`))].toSorted(
    (a, b) => b.localeCompare(a),
  );

  const [year, setYear] = useState<Nullable<string>>(null);

  const selectedYear = year !== null && years.includes(year) ? year : (years[0] ?? null);

  const yearDrafts = drafts.filter(({ certificate }) => `${certificate.year}` === selectedYear);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <FieldGroup>
          <DialogHeader>
            <DialogTitle>{i18n.salary_certificates.text.issue_all_title}</DialogTitle>
            <DialogDescription>
              {i18n.salary_certificates.text.issue_all_description}
            </DialogDescription>
          </DialogHeader>

          <Field>
            <FieldLabel htmlFor={yearId}>{i18n.salary_certificates.label.year}</FieldLabel>
            <Select
              items={years.map((value) => ({ value, label: value }))}
              value={selectedYear}
              onValueChange={(value: Nullable<string>) => startTransition(() => setYear(value))}
              required
            >
              <SelectTrigger id={yearId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <p className="text-xs text-muted-foreground">
            {replacePlaceholders(i18n.salary_certificates.text.selected_employees, {
              "{count}": `${yearDrafts.length}`,
            })}
          </p>

          <DialogFooter>
            <Button type="button">{i18n.salary_certificates.action.issue}</Button>
          </DialogFooter>
        </FieldGroup>
      </DialogContent>
    </Dialog>
  );
};
