import { useActionState, useId } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { BANK_STATEMENT_FILE_MAX_SIZE } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import {
  buildUsePreviewStatementsAction,
  type PreviewedStatements,
} from "~/context/form/preview-statements.form";
import { Button } from "~/ui/components/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { FileInput } from "~/components/core/file-input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const MAX_SIZE_IN_MB = BANK_STATEMENT_FILE_MAX_SIZE / (1024 * 1024);

export const ChooseStatementsFile = ({
  bankRelation,
  onPreviewed,
}: {
  bankRelation: Api["BankRelations"]["Client"]["BankRelation"];
  onPreviewed: (previewed: PreviewedStatements) => void;
}) => {
  const { i18n } = useI18n();
  const fileId = useId();

  const previewStatementsAction = buildUsePreviewStatementsAction({
    bankRelationId: bankRelation.id,
  });

  const previewAction = useActionWithNotifyError<PreviewedStatements>({
    action: async (prevState, formData) => {
      const state = await previewStatementsAction(prevState, formData);

      if (state.name === "ready") {
        onPreviewed(state.result);
      }

      return state;
    },
    errorMsg: i18n.bank_relations.toast.preview_error,
  });

  const [, onAction, pending] = useActionState<FormState<PreviewedStatements>, FormData>(
    previewAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })}>
      <FieldGroup>
        <DialogHeader>
          <DialogTitle>
            {replacePlaceholders(i18n.bank_relations.text.upload_title, {
              "{name}": bankRelation.name,
            })}
          </DialogTitle>
          <DialogDescription>
            {replacePlaceholders(i18n.bank_relations.text.upload_description, {
              "{size}": `${MAX_SIZE_IN_MB}`,
            })}
          </DialogDescription>
        </DialogHeader>

        <Field {...testId(testIds.bankRelations.file)}>
          <FieldLabel htmlFor={fileId}>{i18n.bank_relations.label.file}</FieldLabel>
          <FileInput id={fileId} name="file" accept=".xml" required />
        </Field>

        <DialogFooter>
          <Button type="submit" disabled={pending} {...testId(testIds.bankRelations.uploadFile)}>
            {pending ? i18n.bank_relations.state.uploading : i18n.core.action.continue}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
};
