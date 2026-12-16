import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { Badge } from "~/ui/components/badge";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const BatchJournalBadge = ({
  batchJournal: { batchId, type },
}: {
  batchJournal: NonNullable<Api["JournalSummaries"]["Client"]["JournalSummary"]["batchJournal"]>;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <Badge
      variant="outline"
      render={
        <Link
          to={PayrollPath.create({ organizationId: organization.id }).to({
            path: `/payslips/${batchId}`,
          })}
        />
      }
    >
      {i18n.journal.batch_journal[type]}
    </Badge>
  );
};
