import type { ReactNode, RefObject } from "react";
import { ViewTransition } from "react";
import { Check } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import { cn } from "cn";
import { WizardProgress, type WizardProgressStep } from "~/components/layout/wizard-progress";
import { NOTIFICATION_ICONS } from "~/components/notifications/notification-icon";
import { NotificationLevel } from "~/kit/notifications/notifications.services";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { FieldGroup } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export interface JobWizardDialogResult {
  status: string;
  reason?: Option<string>;
}

export const JobWizardDialog = <Key extends string>({
  open,
  onOpenChange,
  initialFocus,
  steps,
  current,
  empty,
  title,
  description,
  queued,
  jobState,
  result,
  succeeded,
  failed,
  action,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFocus: RefObject<HTMLElement | null>;
  steps: WizardProgressStep<Key>[];
  current: Key;
  empty: boolean;
  title: string;
  description: string;
  queued: Option<{ jobId: string }>;
  jobState: (queued: { jobId: string }) => ReactNode;
  result: Option<JobWizardDialogResult>;
  succeeded: string;
  failed: string;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const { i18n } = useI18n();

  const started = nonNullish(queued);

  const { Icon: FailedIcon, className: failedClassName } =
    NOTIFICATION_ICONS[NotificationLevel.ERROR];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" initialFocus={initialFocus}>
        <FieldGroup>
          {(!empty || started) && (
            <WizardProgress className="mt-4 mb-2" current={current} steps={steps} />
          )}

          {!started && (
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
          )}

          {!started && children}

          {nonNullish(queued) && (
            <div
              className={cn(
                "flex min-h-40 flex-col",
                result?.status !== "failed" && "justify-center",
              )}
            >
              {isNullish(result) && jobState(queued)}

              {result?.status === "completed" && (
                <ViewTransition>
                  <p className="text-center font-medium" {...testId(testIds.jobs.succeeded)}>
                    <Check className="mr-2 inline size-4 align-text-bottom" />
                    {succeeded}
                  </p>
                </ViewTransition>
              )}

              {result?.status === "failed" && (
                <ViewTransition>
                  <div className="flex gap-3">
                    <FailedIcon className={cn("mt-0.5 size-4 shrink-0", failedClassName)} />

                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="font-medium">{failed}</span>

                      {nonNullish(result.reason) && (
                        <span className="max-h-40 overflow-y-auto break-words">
                          {result.reason}
                        </span>
                      )}
                    </div>
                  </div>
                </ViewTransition>
              )}
            </div>
          )}

          {nonNullish(result) && (
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />} {...testId(testIds.jobs.close)}>
                {i18n.core.action.close}
              </DialogClose>
              {result.status === "completed" && action}
            </DialogFooter>
          )}
        </FieldGroup>
      </DialogContent>
    </Dialog>
  );
};
