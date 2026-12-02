import { useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { MigrationStatus } from "@usenullish/nullish-schema/db";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { ReplaceBundle } from "~/components/settings/migrations/datasets/replace-bundle";
import { DeleteBundle } from "~/components/settings/migrations/datasets/delete-bundle";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

type Dataset = Api["MigrationsDatasets"]["Client"]["Dataset"];

export const BundleActions = ({
  migration,
  name,
  datasets,
}: {
  migration: Api["Migrations"]["Client"]["Migration"];
  name: string;
  datasets: [Dataset, ...Dataset[]];
}) => {
  const { i18n } = useI18n();
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const editable = migration.status === MigrationStatus.DRAFT;

  const [record] = datasets;

  return (
    <RecordActions
      record={record}
      items={
        editable && (
          <WriteGuard>
            <DropdownMenuItem onClick={() => setReplaceOpen(true)}>
              {i18n.migrations.action.replace_file}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
              {i18n.core.action.delete}
            </DropdownMenuItem>
          </WriteGuard>
        )
      }
    >
      {editable && (
        <>
          <ReplaceBundle
            migration={migration}
            name={name}
            open={replaceOpen}
            onOpenChange={setReplaceOpen}
          />
          <DeleteBundle
            name={name}
            datasets={datasets}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
          />
        </>
      )}
    </RecordActions>
  );
};
