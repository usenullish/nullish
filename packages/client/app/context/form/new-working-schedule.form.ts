import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import { WorkingSchedulesService } from "~/lib/services/working-schedules.services";
import {
  FormWorkingScheduleFieldsSchema,
  readWorkingScheduleFormFields,
} from "~/context/form/_working-schedule.form";

interface SubmitWorkingScheduleArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

export const buildUseNewWorkingScheduleAction = ({
  organizationId,
}: Pick<SubmitWorkingScheduleArgs, "organizationId">): UseActionStateFn => {
  const useNewWorkingScheduleAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitWorkingSchedule({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewWorkingScheduleAction;
};

const FormCreateWorkingScheduleSchema =
  ApiSchema.WorkingSchedules.CreateWorkingScheduleRequestSchema.extend(
    FormWorkingScheduleFieldsSchema.shape,
  );

const submitWorkingSchedule = async ({
  formData,
  organizationId,
}: SubmitWorkingScheduleArgs): Promise<
  Result<Api["WorkingSchedules"]["Client"]["CreateWorkingScheduleResponse"]>
> => {
  const workingSchedule = FormCreateWorkingScheduleSchema.parse(
    readWorkingScheduleFormFields({ formData }),
  );

  return await WorkingSchedulesService.create().submit({ organizationId, workingSchedule });
};
