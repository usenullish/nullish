import { startTransition, useActionState, useId, useState, ViewTransition } from "react";
import { useRevalidator } from "react-router";
import { nonNullish, type Nullable } from "@usenullish/nullish-common";
import { type Api, MIGRATION_DATASET_FILE_MAX_SIZE } from "@usenullish/nullish-schema/server";
import { MIGRATION_PROVIDER_NAMES } from "~/context/constants/migrations.constants";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseReplaceBundleAction } from "~/context/form/upload-dataset.form";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/ui/components/field";
import { FileInput } from "~/components/core/file-input";
import { errorReason } from "~/kit/error-drawer/errors.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Migration = Api["Migrations"]["Client"]["Migration"];
type UploadBundleResponse = Api["MigrationsDatasets"]["Client"]["UploadBundleResponse"];

const MAX_SIZE_IN_KB = MIGRATION_DATASET_FILE_MAX_SIZE / 1024;

export const ReplaceBundle = ({
  migration,
  name,
  open,
  onOpenChange,
}: {
  migration: Migration;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();

  const fileId = useId();

  const [error, setError] = useState<Nullable<string>>(null);

  const provider = MIGRATION_PROVIDER_NAMES[migration.provider];

  const replaceBundleAction = buildUseReplaceBundleAction({ migrationId: migration.id });

  const [, onAction, pending] = useActionState<FormState<UploadBundleResponse>, FormData>(
    async (prevState, formData) => {
      startTransition(() => setError(null));

      const state = await replaceBundleAction({ prevState, formData });

      if (state.name === "error") {
        startTransition(() =>
          setError(errorReason(state.err) ?? i18n.migrations.text.upload_error),
        );
        return state;
      }

      if (state.name === "ready") {
        await revalidate();
        onOpenChange(false);
      }

      return state;
    },
    INIT_FORM_STATE,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          onSubmit={buildFormSubmit({ onAction })}
          onChange={() => startTransition(() => setError(null))}
        >
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>
                {replacePlaceholders(i18n.migrations.text.replace_title, { "{name}": name })}
              </DialogTitle>
              <DialogDescription>
                {replacePlaceholders(i18n.migrations.text.upload_description, {
                  "{provider}": provider,
                  "{size}": `${MAX_SIZE_IN_KB}`,
                })}
              </DialogDescription>
            </DialogHeader>

            <Field {...testId(testIds.migration.file)}>
              <FieldLabel htmlFor={fileId}>{i18n.migrations.label.file}</FieldLabel>
              <FileInput id={fileId} name="file" accept=".jcsv" required />
            </Field>

            {nonNullish(error) && (
              <ViewTransition>
                <FieldError>{error}</FieldError>
              </ViewTransition>
            )}

            <DialogFooter>
              <Button type="submit" disabled={pending} {...testId(testIds.migration.upload)}>
                {pending ? i18n.migrations.state.uploading : i18n.migrations.action.replace_file}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
