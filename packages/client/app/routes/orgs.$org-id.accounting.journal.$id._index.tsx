import type { Route } from "./+types/orgs.$org-id.accounting.journal.$id._index";
import { useJournalEntry } from "~/context/contexts/journal-entry.context";
import { VatRatesServer } from "~/context/server/vat+rates.server";
import { JournalEntryDetails } from "~/components/journal/details/journal-entry-details";
import { PostingsTable } from "~/components/journal/details/postings-table";
import { PostingsTotals } from "~/components/journal/details/postings-totals";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { AccountingPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) =>
      AccountingPath.create({ organizationId }).to({ path: "/journal" }),
    label: ({ i18n }) => i18n.journal.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await VatRatesServer.create().listAllVatRates(args);
};

// /orgs/:org-id/journal/:id
const JournalEntryDetailsPage = ({ loaderData }: Route.ComponentProps) => {
  const journalEntry = useJournalEntry();

  const {
    entry,
    postings,
    invoiceJournal,
    periodJournal,
    movementJournal,
    batchJournal,
    payslipJournal,
  } = journalEntry;

  return (
    <div className="flex flex-col gap-8">
      <JournalEntryDetails
        entry={entry}
        postings={postings}
        invoiceJournal={invoiceJournal}
        periodJournal={periodJournal}
        movementJournal={movementJournal}
        batchJournal={batchJournal}
        payslipJournal={payslipJournal}
      />

      <PostingsTable journalEntry={journalEntry} vatRates={loaderData?.data ?? []} />

      <PostingsTotals postings={postings} />
    </div>
  );
};

export default JournalEntryDetailsPage;
