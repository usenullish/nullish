import type { Result } from "@usenullish/nullish-common";
import { PayslipContributionType } from "@usenullish/nullish-schema/db";
import { PayslipStatutoryContributionsService } from "~/lib/services/payslip-statutory-contributions.services";
import { PayslipOrganizationContributionsService } from "~/lib/services/payslip-organization-contributions.services";
import { PayslipIndividualContributionsService } from "~/lib/services/payslip-individual-contributions.services";
import { PayslipStatutoryAdminCostsService } from "~/lib/services/payslip-statutory-admin-costs.services";

interface PayslipContributionRecords {
  segment: string;
  delete: (args: { id: string }) => Promise<Result<void>>;
}

export const payslipContributionRecords: Record<
  PayslipContributionType,
  PayslipContributionRecords
> = {
  [PayslipContributionType.STATUTORY]: {
    segment: "statutory-contributions",
    delete: PayslipStatutoryContributionsService.create().delete,
  },
  [PayslipContributionType.ORGANIZATION]: {
    segment: "organization-contributions",
    delete: PayslipOrganizationContributionsService.create().delete,
  },
  [PayslipContributionType.INDIVIDUAL]: {
    segment: "individual-contributions",
    delete: PayslipIndividualContributionsService.create().delete,
  },
  [PayslipContributionType.ADMIN_COST]: {
    segment: "admin-costs",
    delete: PayslipStatutoryAdminCostsService.create().delete,
  },
};
