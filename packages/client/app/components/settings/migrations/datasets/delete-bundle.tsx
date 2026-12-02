import type { Result } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { MigrationsService } from "~/lib/services/migrations.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type Dataset = Api["MigrationsDatasets"]["Client"]["Dataset"];

export const DeleteBundle = ({
  name,
  datasets,
  open,
  onOpenChange,
}: {
  name: string;
  datasets: Dataset[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  const deleteBundle = async (): Promise<Result<void>> => {
    const results = await Promise.all(
      datasets.map(({ id }) => MigrationsService.create().deleteDataset({ datasetId: id })),
    );

    return (
      results.find(({ status }) => status === "error") ?? { status: "success", result: undefined }
    );
  };

  return (
    <DeleteRecord
      delete={deleteBundle}
      texts={{
        title: replacePlaceholders(i18n.migrations.text.delete_file_title, { "{name}": name }),
        description: i18n.migrations.text.delete_file_description,
        success: i18n.migrations.toast.delete_file_success,
        error: i18n.migrations.toast.delete_file_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
