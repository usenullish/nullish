import type { Api } from "@usenullish/nullish-schema/server";
import { Check } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { Badge } from "~/ui/components/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/ui/components/tooltip";
import { SortableHeader } from "~/components/core/sortable-header";
import { WageTypeActions } from "~/components/settings/payroll/wage-types/list/wage-type-actions";
import { useOptionalAccounts } from "~/context/contexts/accounts.context";
import { useAccountName } from "~/kit/data/accounts.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";
import { useCertificateBoxLabel } from "~/kit/data/wage-types.hooks";

type WageTypeSummary = Api["WageTypeSummaries"]["Client"]["WageTypeSummary"];

export const WageTypeSummariesTable = ({ summaries }: { summaries: WageTypeSummary[] }) => {
  const { i18n } = useI18n();

  const accounts = useOptionalAccounts();
  const accountName = useAccountName();

  const certificateBoxLabel = useCertificateBoxLabel();

  const names = new Map(Object.entries(i18n.lexicon.payroll.wage_types));

  const nameOf = ({ wageType: { code, name } }: WageTypeSummary): string =>
    name ?? names.get(code) ?? "";

  const accountOf = ({ wageType: { accountId } }: WageTypeSummary): string => {
    const account = accounts?.find(({ id }) => id === accountId);

    return account === undefined ? "" : `${account.code} · ${accountName(account)}`;
  };

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="code" label={i18n.core.label.code} />
          <SortableHeader field="name" label={i18n.core.label.name} />
          <SortableHeader field="kind" label={i18n.wage_types.label.kind} />
          <TableHead>{i18n.wage_types.label.account}</TableHead>
          <SortableHeader field="inGrossSalary" label={i18n.wage_types.label.gross_salary} />
          <SortableHeader
            field="salaryCertificateBox"
            label={i18n.wage_types.label.certificate_box}
          />
          <TableHead>{i18n.wage_types.label.contributions}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {summaries.length === 0 && (
          <TableRow>
            <TableCell colSpan={8} className="text-muted-foreground">
              <ListEmpty label={i18n.wage_types.text.empty} />
            </TableCell>
          </TableRow>
        )}

        {summaries.map((summary) => {
          const { wageType, contributions, systemPurpose } = summary;

          return (
            <TableRow key={wageType.id}>
              <TableCell className="tabular-nums">{wageType.code}</TableCell>
              <TableCell className="whitespace-normal">
                <span className="flex flex-wrap items-center gap-2">
                  {nameOf(summary)}
                  {systemPurpose !== null && (
                    <Badge variant="outline">{i18n.wage_types.text.system}</Badge>
                  )}
                </span>
              </TableCell>
              <TableCell>{i18n.wage_types.kind[wageType.kind]}</TableCell>
              <TableCell className="whitespace-normal">{accountOf(summary)}</TableCell>
              <TableCell>
                {wageType.inGrossSalary && (
                  <Check className="size-4" aria-label={i18n.wage_types.label.gross_salary} />
                )}
              </TableCell>
              <TableCell className="whitespace-normal">
                {wageType.salaryCertificateBox === null
                  ? ""
                  : certificateBoxLabel(wageType.salaryCertificateBox)}
              </TableCell>
              <TableCell className="whitespace-normal">
                <span className="flex flex-wrap items-center gap-2">
                  {contributions.map((contribution) => (
                    <Tooltip key={contribution}>
                      <TooltipTrigger render={<Badge variant="outline" />}>
                        {i18n.wage_types.contribution[contribution]}
                      </TooltipTrigger>
                      <TooltipContent>
                        {i18n.wage_types.contribution_name[contribution]}
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </span>
              </TableCell>
              <TableCell className="w-px">
                <WageTypeActions summary={summary} name={nameOf(summary) || wageType.code} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
