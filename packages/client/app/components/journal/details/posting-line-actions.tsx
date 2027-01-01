import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { type Nullable, nonNullish } from "@usenullish/nullish-common";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { RecordDetails } from "~/components/core/record-details";
import type { JournalLinePostings, Posting } from "~/components/journal/form/_journal-lines";
import { JOURNAL_POSTING_SIDES } from "~/context/form/_journal.form";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PostingLineActions = ({ line }: { line: JournalLinePostings }) => {
  const { i18n } = useI18n();
  const [details, setDetails] = useState<Nullable<Posting>>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={i18n.core.action.more_actions} />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{i18n.core.action.details}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {JOURNAL_POSTING_SIDES.map((side) => {
                const posting = line[side];

                return (
                  nonNullish(posting) && (
                    <DropdownMenuItem key={side} onClick={() => setDetails(posting)}>
                      {i18n.core.label[side]}
                    </DropdownMenuItem>
                  )
                );
              })}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>

      {nonNullish(details) && (
        <RecordDetails
          open
          onOpenChange={(open) => {
            if (!open) {
              setDetails(null);
            }
          }}
          record={details}
        />
      )}
    </>
  );
};
