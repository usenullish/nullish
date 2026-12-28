import { startTransition, useActionState, useId, useState, ViewTransition } from "react";
import { useRevalidator } from "react-router";
import { nonNullish, type Nullable } from "@usenullish/nullish-common";
import { type Api, MIGRATION_DATASET_FILE_MAX_SIZE } from "@usenullish/nullish-schema/server";
import { MigrationDatasetType } from "@usenullish/nullish-schema/db";
import { MIGRATION_PROVIDER_NAMES } from "~/context/constants/migrations.constants";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseUploadBundleAction } from "~/context/form/upload-dataset.form";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "~/ui/components/field";
import { Input } from "~/ui/components/input";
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

const BUNDLE_TYPES = [
  MigrationDatasetType.ACCOUNTS,
  MigrationDatasetType.CLIENTS,
  MigrationDatasetType.BALANCES,
];

export const UploadBundle = ({
  migration,
  open,
  onOpenChange,
}: {
  migration: Migration;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();

  const typeId = useId();
  const validOnId = useId();
  const fileId = useId();

  const [types, setTypes] = useState<MigrationDatasetType[]>(BUNDLE_TYPES);
  const [error, setError] = useState<Nullable<string>>(null);

  const provider = MIGRATION_PROVIDER_NAMES[migration.provider];

  const uploadBundleAction = buildUseUploadBundleAction({ migrationId: migration.id });

  const [, onAction, pending] = useActionState<FormState<UploadBundleResponse>, FormData>(
    async (prevState, formData) => {
      startTransition(() => setError(null));

      const state = await uploadBundleAction({ prevState, formData });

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

  const toggleType = ({ value, checked }: { value: MigrationDatasetType; checked: boolean }) =>
    startTransition(() => {
      setError(null);
      setTypes((selected) =>
        checked ? [...selected, value] : selected.filter((type) => type !== value),
      );
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          onSubmit={buildFormSubmit({ onAction })}
          onChange={() => startTransition(() => setError(null))}
        >
          <FieldGroup>
            <DialogHeader>
              <DialogTitle>{i18n.migrations.text.upload_title}</DialogTitle>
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

            <FieldSet>
              <FieldLegend variant="label">{i18n.core.label.type}</FieldLegend>
              {BUNDLE_TYPES.map((value) => (
                <Field key={value} orientation="horizontal">
                  <Checkbox
                    id={`${typeId}-${value}`}
                    checked={types.includes(value)}
                    onCheckedChange={(checked) => toggleType({ value, checked })}
                    {...testId(`${testIds.migration.type}-${value}`)}
                  />
                  <FieldLabel htmlFor={`${typeId}-${value}`} className="font-normal">
                    {i18n.migrations.type[value]}
                  </FieldLabel>
                  {types.includes(value) && <input type="hidden" name="types" value={value} />}
                </Field>
              ))}
            </FieldSet>

            {types.includes(MigrationDatasetType.BALANCES) && (
              <Field>
                <FieldLabel htmlFor={validOnId}>{i18n.migrations.label.valid_on}</FieldLabel>
                <Input
                  id={validOnId}
                  name="validOn"
                  type="date"
                  required
                  {...testId(testIds.migration.validOn)}
                />
              </Field>
            )}

            {nonNullish(error) && (
              <ViewTransition>
                <FieldError>{error}</FieldError>
              </ViewTransition>
            )}

            <DialogFooter>
              <Button
                type="submit"
                disabled={pending || types.length === 0}
                {...testId(testIds.migration.upload)}
              >
                {pending ? i18n.migrations.state.uploading : i18n.migrations.action.add_file}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};
