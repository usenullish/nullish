import { ContributionRateType } from "@usenullish/nullish-schema/composites";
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
import { Badge } from "~/ui/components/badge";
import { SortableHeader } from "~/components/core/sortable-header";
import { Amount } from "~/components/core/amount";
import { ContributionRateActions } from "~/components/settings/payroll/contributions/list/contribution-rate-actions";
import { StatutoryAdminCostRateActions } from "~/components/settings/payroll/admin-costs/list/statutory-admin-cost-rate-actions";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatNumber } from "~/kit/format/number.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

export const ContributionRateSummariesTable = ({
  summaries,
}: {
  summaries: ContributionRateSummary[];
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();
  const formatDate = useFormatDate();
  const formatNumber = useFormatNumber();

  const currencyCode = accountingSettings?.baseCurrency;

  const contributionOf = (summary: ContributionRateSummary): string =>
    i18n.lexicon.payroll.contributions[summary.rate.contribution];

  const legalSexOf = (summary: ContributionRateSummary) =>
    summary.type === ContributionRateType.ORGANIZATION ? summary.rate.legalSex : null;

  const minSalaryOf = (summary: ContributionRateSummary) =>
    summary.type === ContributionRateType.ORGANIZATION ? summary.rate.annualMinSalary : null;

  const maxSalaryOf = (summary: ContributionRateSummary) =>
    summary.type === ContributionRateType.ADMIN_COST ? null : summary.rate.annualMaxSalary;

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="contribution" label={i18n.contributions.label.contribution} />
          <SortableHeader field="payer" label={i18n.contributions.label.payer} />
          <SortableHeader field="rate" label={i18n.core.label.rate} />
          <SortableHeader field="annualMinSalary" label={i18n.contributions.label.min_salary} />
          <SortableHeader field="annualMaxSalary" label={i18n.contributions.label.max_salary} />
          <SortableHeader field="startOn" label={i18n.core.label.from} />
          <SortableHeader field="endOn" label={i18n.core.label.to} />
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {summaries.length === 0 && (
          <TableRow>
            <TableCell colSpan={8} className="text-muted-foreground">
              <ListEmpty label={i18n.contributions.text.empty} />
            </TableCell>
          </TableRow>
        )}

        {summaries.map((summary) => {
          const { rate } = summary;
          const minSalary = minSalaryOf(summary);
          const maxSalary = maxSalaryOf(summary);
          const legalSex = legalSexOf(summary);

          return (
            <TableRow key={rate.id} {...testId(testIds.contributionRates.summary)}>
              <TableCell className="whitespace-normal">
                <span className="flex flex-wrap items-center gap-2">
                  {contributionOf(summary)}
                  {summary.type === ContributionRateType.STATUTORY && (
                    <Badge variant="outline">{i18n.contributions.text.statutory}</Badge>
                  )}
                  {summary.type === ContributionRateType.ADMIN_COST && (
                    <Badge variant="outline">{i18n.admin_costs.text.admin_costs}</Badge>
                  )}
                  {legalSex !== null && (
                    <Badge variant="outline">{i18n.contributions.legal_sex[legalSex]}</Badge>
                  )}
                </span>
              </TableCell>
              <TableCell>{i18n.contributions.payer[rate.payer]}</TableCell>
              <TableCell className="tabular-nums">
                {formatNumber({ value: rate.rate, maximumFractionDigits: 4 })} %
              </TableCell>
              <TableCell className="tabular-nums">
                {minSalary === null ? (
                  ""
                ) : (
                  <Amount amount={minSalary} currencyCode={currencyCode} />
                )}
              </TableCell>
              <TableCell className="tabular-nums">
                {maxSalary === null ? (
                  ""
                ) : (
                  <Amount amount={maxSalary} currencyCode={currencyCode} />
                )}
              </TableCell>
              <TableCell>{formatDate(rate.startOn)}</TableCell>
              <TableCell>{rate.endOn === null ? "" : formatDate(rate.endOn)}</TableCell>
              <TableCell className="w-px">
                {summary.type === ContributionRateType.ORGANIZATION && (
                  <ContributionRateActions rate={summary.rate} />
                )}
                {summary.type === ContributionRateType.ADMIN_COST && (
                  <StatutoryAdminCostRateActions rate={summary.rate} />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
