import { type FormEvent, startTransition, useActionState } from "react";
import { useNavigate } from "react-router";
import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseImportStatementsAction } from "~/context/form/import-statements.form";
import type { PreviewedStatements } from "~/context/form/preview-statements.form";
import { BankingPath } from "~/navigation";
import { Button } from "~/ui/components/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/ui/components/dialog";
import { FieldGroup } from "~/ui/components/field";
import { Amount } from "~/components/core/amount";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type BankRelation = Api["BankRelations"]["Client"]["BankRelation"];
type PreviewStatement = Api["BankRelations"]["Client"]["PreviewStatement"];
type ImportStatementsResponse = Api["BankRelations"]["Client"]["ImportStatementsResponse"];

export const ReviewStatements = ({
  bankRelation,
  previewed: { file, preview },
  onBack,
  onImported,
}: {
  bankRelation: BankRelation;
  previewed: PreviewedStatements;
  onBack: () => void;
  onImported: () => void;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigate = useNavigate();
  const organization = useOrganization();

  const nothingNew = preview.statements.every(
    (statement) => statement.type === "already_imported" || statement.movements.counts.new === 0,
  );

  const importStatementsAction = buildUseImportStatementsAction({
    bankRelationId: bankRelation.id,
  });

  const importAction = useActionWithNotifyError<ImportStatementsResponse>({
    action: async (prevState, formData) => {
      const state = await importStatementsAction(prevState, formData);

      if (state.name === "ready") {
        const {
          statements: { processed },
          movements: { inserted, existing },
        } = state.result;

        notifySuccess({
          msg:
            processed === 0
              ? i18n.bank_relations.toast.import_already
              : replacePlaceholders(i18n.bank_relations.toast.import_success, {
                  "{inserted}": `${inserted}`,
                  "{existing}": `${existing}`,
                }),
        });

        onImported();

        await navigate(
          BankingPath.create({ organizationId: organization.id }).to({
            path:
              inserted > 0
                ? `/${bankRelation.id}/reconcile`
                : `/${bankRelation.id}?status=unreconciled`,
          }),
        );
      }

      return state;
    },
    errorMsg: i18n.bank_relations.toast.import_error,
  });

  const [, onAction, pending] = useActionState<FormState<ImportStatementsResponse>, FormData>(
    importAction,
    INIT_FORM_STATE,
  );

  const onSubmit = ($event: FormEvent<HTMLFormElement>) => {
    $event.preventDefault();

    const formData = new FormData();
    formData.append("file", file);

    startTransition(() => onAction(formData));
  };

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <DialogHeader>
          <DialogTitle>{i18n.bank_relations.text.preview_title}</DialogTitle>
          <DialogDescription>
            {nothingNew
              ? i18n.bank_relations.text.preview_nothing_new
              : replacePlaceholders(i18n.bank_relations.text.preview_description, {
                  "{name}": bankRelation.name,
                })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {preview.statements.map((statement) => (
            <StatementPreview key={statement.bankStatementId} statement={statement} />
          ))}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onBack} disabled={pending}>
            {i18n.core.action.back}
          </Button>

          <Button
            type="submit"
            disabled={pending || nothingNew}
            {...testId(testIds.bankRelations.importFile)}
          >
            {pending ? i18n.bank_relations.state.importing : i18n.bank_relations.action.import}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
};

const StatementPreview = ({ statement }: { statement: PreviewStatement }) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();

  if (statement.type === "already_imported") {
    return (
      <p className="text-xs text-muted-foreground">
        {i18n.bank_relations.text.preview_already_imported}
      </p>
    );
  }

  const {
    currency,
    openingBalance,
    closingBalance,
    movements: { counts, amounts, firstBookedOn },
  } = statement;

  const rows = [
    {
      label: i18n.bank_relations.label.movements,
      tid: testIds.bankRelations.previewMovements,
      value: (
        <>
          <p>
            {nonNullish(firstBookedOn)
              ? replacePlaceholders(i18n.bank_relations.text.preview_new_since, {
                  "{new}": `${counts.new}`,
                  "{date}": formatDate(firstBookedOn),
                })
              : replacePlaceholders(i18n.bank_relations.text.preview_new, {
                  "{new}": `${counts.new}`,
                })}
          </p>
          {counts.existing > 0 && (
            <p>
              {replacePlaceholders(i18n.bank_relations.text.preview_existing, {
                "{existing}": `${counts.existing}`,
              })}
            </p>
          )}
        </>
      ),
    },
    {
      label: i18n.bank_relations.label.received,
      tid: testIds.bankRelations.previewReceived,
      value: <Amount amount={amounts.received} currencyCode={currency} />,
    },
    {
      label: i18n.bank_relations.label.paid,
      tid: testIds.bankRelations.previewPaid,
      value: <Amount amount={amounts.paid} currencyCode={currency} />,
    },
    {
      label: i18n.bank_relations.label.balance,
      tid: testIds.bankRelations.previewBalance,
      value: (
        <>
          <Amount amount={openingBalance} currencyCode={currency} /> →{" "}
          <Amount amount={closingBalance} currencyCode={currency} />
        </>
      ),
    },
  ];

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
      {rows.map(({ label, value, tid }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd {...testId(tid)}>{value}</dd>
        </div>
      ))}
    </dl>
  );
};
