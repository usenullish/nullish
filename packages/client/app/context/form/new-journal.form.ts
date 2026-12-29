import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { isNullish, type Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { JournalService } from "~/lib/services/journal.services";
import type { FormAction } from "~/context/form/form";
import type { ApiStreamArgs } from "~/lib/api/_api.browser";
import {
  readJournalPostingFormFields,
  readJournalPostingsFormRows,
} from "~/context/form/_journal.form";
import { readTextFormField } from "~/context/form/_contact-details.form";

interface SubmitJournalArgs extends ApiStreamArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

type CreatedJournal = Api["Journal"]["Client"]["CreateJournalEntryResponse"];

export const buildUseNewJournalAction = ({
  organizationId,
}: Pick<SubmitJournalArgs, "organizationId">): FormAction<CreatedJournal> => {
  const useNewOrganizationAction: FormAction<CreatedJournal> = async ({ formData, context }) => {
    const result = await submitJournal({ formData, organizationId, streamId: context?.streamId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useNewOrganizationAction;
};

const submitJournal = async ({
  organizationId,
  streamId,
  ...rest
}: SubmitJournalArgs): Promise<Result<CreatedJournal>> => {
  try {
    const body = build(rest);

    return await JournalService.create().submit({
      organizationId,
      body,
      streamId,
    });
  } catch (err: unknown) {
    console.log(err);
    return { status: "error", err };
  }
};

const FormCreateJournalEntrySchema = z.strictObject({
  entry: ApiSchema.Journal.CreateJournalEntryRequestSchema.shape.entry.extend({
    validOn: z.coerce.date(),
  }),
  postings: z
    .array(
      ApiSchema.Journal.CreateJournalEntryRequestSchema.shape.postings.element.extend({
        debit: z.coerce.bigint(),
        credit: z.coerce.bigint(),
        exchangeRate: z.coerce.number(),
      }),
    )
    .min(2),
});

const build = ({
  formData,
}: Omit<
  SubmitJournalArgs,
  "organizationId" | "streamId"
>): Api["Journal"]["Client"]["CreateJournalEntryBody"] => {
  return FormCreateJournalEntrySchema.parse({
    entry: {
      validOn: formData.get("validOn"),
      reference: readTextFormField({ formData, key: "reference" }),
    },
    postings: readJournalPostingsFormRows({
      formData,
      readPosting: ({ formData, row, side }) => {
        const fields = readJournalPostingFormFields({ formData, row, side });

        return isNullish(fields)
          ? undefined
          : {
              ...fields,
              vatRateId: readTextFormField({ formData, key: `postings[${row}].${side}.vatRateId` }),
            };
      },
    }),
  });
};
