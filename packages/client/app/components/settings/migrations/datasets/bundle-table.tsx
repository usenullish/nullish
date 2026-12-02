import { TriangleAlert } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { MigrationDatasetType } from "@usenullish/nullish-schema/db";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { BundleActions } from "~/components/settings/migrations/datasets/bundle-actions";
import { useFormatDateTime } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

type Dataset = Api["MigrationsDatasets"]["Client"]["Dataset"];

export const BundleTable = ({
  migration,
  datasets,
  alreadyImportedDatasets = [],
}: {
  migration: Api["Migrations"]["Client"]["Migration"];
  datasets: Dataset[];
  alreadyImportedDatasets?: Api["MigrationDatasetSummaries"]["Client"]["DatasetSummary"][];
}) => {
  const { i18n } = useI18n();
  const formatDateTime = useFormatDateTime();

  const bundles = Object.entries(Object.groupBy(datasets, ({ name }) => name)).flatMap(
    ([name, files]): { name: string; datasets: [Dataset, ...Dataset[]] }[] => {
      const [first, ...rest] = files ?? [];
      return first === undefined ? [] : [{ name, datasets: [first, ...rest] }];
    },
  );

  const probablyImported = (files: Dataset[]) =>
    files.some(
      ({ type, name }) =>
        [MigrationDatasetType.JOURNAL, MigrationDatasetType.BALANCES].includes(type) &&
        alreadyImportedDatasets.some(
          ({ dataset }) => dataset.type === type && dataset.name === name,
        ),
    );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.migrations.label.file}</TableHead>
            <TableHead>{i18n.core.label.type}</TableHead>
            <TableHead>{i18n.core.label.updated_at}</TableHead>
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {bundles.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-muted-foreground">
                {i18n.migrations.text.empty_files}
              </TableCell>
            </TableRow>
          ) : (
            bundles.map(({ name, datasets: files }) => (
              <TableRow key={name}>
                <TableCell className="whitespace-normal">
                  {name}
                  {probablyImported(files) && (
                    <TriangleAlert className="ml-2 inline size-3 text-amber-700 dark:text-amber-400" />
                  )}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {files.map(({ type }) => i18n.migrations.type[type]).join(", ")}
                </TableCell>
                <TableCell className="tabular-nums">{formatDateTime(files[0].updatedAt)}</TableCell>
                <TableCell className="w-px">
                  <BundleActions migration={migration} name={name} datasets={files} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {bundles.some(({ datasets: files }) => probablyImported(files)) && (
        <p className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
          <TriangleAlert className="size-3" />
          {i18n.migrations.text.probably_imported}
        </p>
      )}
    </>
  );
};
