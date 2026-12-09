import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { WorkingSchedulesService } from "~/lib/services/working-schedules.services";
import {
  FormWorkingScheduleFieldsSchema,
  readWorkingScheduleFormFields,
} from "~/context/form/_working-schedule.form";

interface SubmitWorkingScheduleEditArgs {
  formData: FormData;
  workingScheduleId: Api["WorkingSchedules"]["Client"]["WorkingSchedule"]["id"];
}

export const buildUseWorkingScheduleEditAction = ({
  workingScheduleId,
}: Pick<SubmitWorkingScheduleEditArgs, "workingScheduleId">): UseActionStateFn => {
  const useWorkingScheduleEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitWorkingScheduleEdit({ formData, workingScheduleId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useWorkingScheduleEditAction;
};

const FormWorkingScheduleEditSchema =
  ApiSchema.WorkingSchedules.UpdateWorkingScheduleRequestSchema.extend({
    ...FormWorkingScheduleFieldsSchema.shape,
    version: z.coerce.number(),
  });

const submitWorkingScheduleEdit = async ({
  formData,
  workingScheduleId,
}: SubmitWorkingScheduleEditArgs): Promise<
  Result<Api["WorkingSchedules"]["Client"]["UpdateWorkingScheduleResponse"]>
> => {
  const values = FormWorkingScheduleEditSchema.parse({
    ...readWorkingScheduleFormFields({ formData }),
    version: formData.get("version"),
  });

  return await WorkingSchedulesService.create().update({ workingScheduleId, values });
};
