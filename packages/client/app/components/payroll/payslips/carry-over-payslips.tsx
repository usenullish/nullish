import { useActionState, useId } from "react";
import { Navigate } from "react-router";
import { TriangleAlert } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseCarryOverPayslipsAction } from "~/context/form/carry-over-payslips.form";
import { useOrganization } from "~/context/contexts/organization.context";
import { Pagination } from "~/components/core/pagination";
import { usePayslipsSelection } from "~/components/payroll/payslips/_payslips-selection.hooks";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { Alert, AlertDescription } from "~/ui/components/alert";
import { Button } from "~/ui/components/button";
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
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";

export const CarryOverPayslips = ({
  batch,
  payslipSummaries,
}: {
  batch: Api["Batches"]["Client"]["Batch"];
  payslipSummaries: Api["PayslipSummaries"]["Client"]["PayslipSummary"][];
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const organization = useOrganization();
  const statusId = useId();

  const { selection, toggle, toggleAll } = usePayslipsSelection({
    payslipSummaries,
    status: PayslipStatus.DRAFT,
  });

  const carryOverWithNotifyErrorAction = useActionWithNotifyError({
    action: buildUseCarryOverPayslipsAction({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.carry_over_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    carryOverWithNotifyErrorAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready" || batch.status !== BatchStatus.DRAFT) {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId: organization.id }).to({
          path: `/payslips/${batch.id}`,
        })}
        replace
      />
    );
  }

  const statuses = [PayslipStatus.PAID, PayslipStatus.ISSUED].map((value) => ({
    value,
    label: i18n.payslips.status[value],
  }));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xs font-medium">
        {replacePlaceholders(i18n.payslips.text.carry_over_title, {
          "{month}": formatMonth(batch.startOn),
        })}
      </h1>

      <PayslipsTable
        payslipSummaries={payslipSummaries}
        selectable
        selectableStatus={PayslipStatus.DRAFT}
        withActions={false}
        selection={selection}
        onToggle={toggle}
        onToggleAll={toggleAll}
      />

      <Pagination count={payslipSummaries.length} />

      <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl">
        <FieldGroup>
          {[...selection.keys()].map((id) => (
            <input key={id} type="hidden" name="payslipIds" value={id} />
          ))}

          <p className="text-xs text-muted-foreground">
            {replacePlaceholders(
              selection.size === 1
                ? i18n.payslips.text.selected_payslip
                : i18n.payslips.text.selected_payslips,
              { "{count}": `${selection.size}` },
            )}
          </p>

          <Field>
            <FieldLabel htmlFor={statusId}>{i18n.core.label.status}</FieldLabel>
            <Select items={statuses} name="status" defaultValue={PayslipStatus.PAID} required>
              <SelectTrigger id={statusId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Alert variant="warning">
            <TriangleAlert />
            <AlertDescription>{i18n.payslips.text.carry_over_warning}</AlertDescription>
          </Alert>

          <Field>
            <Button
              type="submit"
              disabled={pending || selection.size === 0 || selection.size > PAY_PAYSLIPS_MAX}
            >
              {pending ? i18n.payslips.state.carrying_over : i18n.payslips.action.carry_over}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </div>
  );
};
