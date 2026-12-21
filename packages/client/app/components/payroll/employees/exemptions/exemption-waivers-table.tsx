import type { Api } from "@usenullish/nullish-schema/server";
import { ExemptionWaiverActions } from "~/components/payroll/employees/exemptions/exemption-waiver-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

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
          <TableHead>{i18n.core.label.type}</TableHead>
          <TableHead>{i18n.core.label.start}</TableHead>
          <TableHead>{i18n.core.label.end}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {waivers.length === 0 ? (
          <TableRow>
            <TableCell colSpan={4} className="text-muted-foreground">
              {i18n.exemptions.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          waivers
            .toSorted((a, b) => b.startYear - a.startYear)
            .map((waiver) => (
              <TableRow key={waiver.id} {...testId(testIds.exemptions.waiver)}>
                <TableCell>{i18n.exemptions.type[waiver.type]}</TableCell>
                <TableCell className="tabular-nums">{waiver.startYear}</TableCell>
                <TableCell className="tabular-nums">{waiver.endYear ?? ""}</TableCell>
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
