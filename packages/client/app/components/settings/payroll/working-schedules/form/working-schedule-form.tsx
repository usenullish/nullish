import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { WorkingScheduleFields } from "~/components/settings/payroll/working-schedules/form/working-schedule-fields";
import { VersionInput } from "~/components/core/version-input";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const WorkingScheduleForm = ({
  onAction,
  pending,
  workingSchedule,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  workingSchedule?: Api["WorkingSchedules"]["Client"]["WorkingSchedule"];
  texts: { title: string; submit: string; submitting: string };
}) => (
  <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
    {workingSchedule !== undefined && <VersionInput version={workingSchedule.version} />}

    <FieldGroup>
      <h1 className="text-xs font-medium">{title}</h1>

      <WorkingScheduleFields workingSchedule={workingSchedule} />

      <Field>
        <Button type="submit" disabled={pending} {...testId(testIds.workingSchedules.submit)}>
          {pending ? submitting : submit}
        </Button>
      </Field>
    </FieldGroup>
  </form>
);
