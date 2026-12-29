import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { SortableHeader } from "~/components/core/sortable-header";
import { MigrationStatusBadge } from "~/components/settings/migrations/list/migration-status-badge";
import { MigrationActions } from "~/components/settings/migrations/list/migration-actions";
import { MIGRATION_PROVIDER_NAMES } from "~/context/constants/migrations.constants";
import { useFormatDateTime } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";

export const MigrationsTable = ({
  migrations,
}: {
  migrations: Api["Migrations"]["Client"]["Migration"][];
}) => {
  const { i18n } = useI18n();
  const formatDateTime = useFormatDateTime();

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="createdAt" label={i18n.migrations.label.created_at} />
          <TableHead>{i18n.core.label.from}</TableHead>
          <SortableHeader field="status" label={i18n.core.label.status} />
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {migrations.length === 0 ? (
          <TableRow>
            <TableCell colSpan={4} className="text-muted-foreground">
              <ListEmpty label={i18n.migrations.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          migrations.map((migration) => (
            <TableRow key={migration.id}>
              <TableCell className="tabular-nums">{formatDateTime(migration.createdAt)}</TableCell>
              <TableCell className="whitespace-normal">
                {MIGRATION_PROVIDER_NAMES[migration.provider]}
              </TableCell>
              <TableCell>
                <MigrationStatusBadge status={migration.status} />
              </TableCell>
              <TableCell className="w-px">
                <MigrationActions migration={migration} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
