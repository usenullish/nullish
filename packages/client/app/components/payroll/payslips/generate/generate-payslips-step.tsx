import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { WizardProgress } from "~/components/layout/wizard-progress";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

const GENERATE_PAYSLIPS_STEPS = ["payslips", "rates", "processing", "result"] as const;

type GeneratePayslipsStepKey = (typeof GENERATE_PAYSLIPS_STEPS)[number];

type OrganizationId = Api["Organizations"]["Client"]["Organization"]["id"];

export const payslipsPath = ({ organizationId }: { organizationId: OrganizationId }): string =>
  PayrollPath.create({ organizationId }).to({ path: "/payslips" });

export const generatePayslipsPath = ({
  organizationId,
  batchId,
}: {
  organizationId: OrganizationId;
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}): string => PayrollPath.create({ organizationId }).to({ path: `/payslips/${batchId}/generate` });

export const GeneratePayslipsStep = ({
  organizationId,
  title,
  current,
  withRates,
  intro,
  children,
}: {
  organizationId: OrganizationId;
  title: string;
  current: GeneratePayslipsStepKey;
  withRates: boolean;
  intro?: string;
  children: React.ReactNode;
}) => {
  const { i18n } = useI18n();

  return (
    <WizardLayout title={title} closeTo={payslipsPath({ organizationId })}>
      <WizardProgress
        current={current}
        steps={GENERATE_PAYSLIPS_STEPS.filter((key) => withRates || key !== "rates").map((key) => ({
          key,
          label: i18n.payslips.wizard[key],
        }))}
      />

      {nonNullish(intro) && <p className="text-xs text-foreground">{intro}</p>}

      {children}
    </WizardLayout>
  );
};
