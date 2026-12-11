import type { Api } from "@usenullish/nullish-schema/server";
import { ExemptionWaiverActions } from "~/components/payroll/employees/retirement/exemption-waiver-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useI18n } from "~/kit/i18n/i18n.context";

export const ExemptionWaiversTable = ({
  waivers,
}: {
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
}) => {
  const { i18n } = useI18n();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.retirement.label.waived_exemption}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {waivers.length === 0 ? (
          <TableRow>
            <TableCell colSpan={2} className="text-muted-foreground">
              {i18n.retirement.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          waivers
            .toSorted((a, b) => b.year - a.year)
            .map((waiver) => (
              <TableRow key={waiver.id}>
                <TableCell className="tabular-nums">{waiver.year}</TableCell>
                <TableCell className="w-px">
                  <ExemptionWaiverActions waiver={waiver} />
                </TableCell>
              </TableRow>
            ))
        )}
      </TableBody>
    </Table>
  );
};
