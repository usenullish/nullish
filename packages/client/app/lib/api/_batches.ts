import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiBatchesGetByIdArgs {
  id: Api["Batches"]["Client"]["Batch"]["id"];
}

export interface ApiBatchesWritableArgs {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}
