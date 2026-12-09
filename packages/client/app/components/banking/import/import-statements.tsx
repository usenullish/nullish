import { startTransition, useState, ViewTransition } from "react";
import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { PreviewedStatements } from "~/context/form/preview-statements.form";
import { ChooseStatementsFile } from "~/components/banking/import/choose-statements-file";
import { ReviewStatements } from "~/components/banking/import/review-statements";
import { Dialog, DialogContent } from "~/ui/components/dialog";

export const ImportStatements = ({
  bankRelation,
  open,
  onOpenChange,
}: {
  bankRelation: Api["BankRelations"]["Client"]["BankRelation"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const [previewed, setPreviewed] = useState<Option<PreviewedStatements>>(undefined);

  const reset = () => startTransition(() => setPreviewed(undefined));

  const onDialogOpenChange = (open: boolean) => {
    if (!open) {
      reset();
    }

    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={onDialogOpenChange}>
      <DialogContent>
        <ViewTransition>
          {isNullish(previewed) ? (
            <ChooseStatementsFile
              bankRelation={bankRelation}
              onPreviewed={(result) => startTransition(() => setPreviewed(result))}
            />
          ) : (
            <ReviewStatements
              bankRelation={bankRelation}
              previewed={previewed}
              onBack={reset}
              onImported={() => onDialogOpenChange(false)}
            />
          )}
        </ViewTransition>
      </DialogContent>
    </Dialog>
  );
};
