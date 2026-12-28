import type { Option } from "@usenullish/nullish-common";
import type { DbNotification } from "@usenullish/nullish-schema/db";

export type FormState<T = undefined> =
  | { name: "init" }
  | { name: "ready"; result: T }
  | { name: "error"; err: unknown };

export const INIT_FORM_STATE = { name: "init" } as const;

export interface ActionContext {
  streamId?: Option<DbNotification["Core"]["StreamId"]>;
}

// TODO: transform args into in object {prevState, formData, context}
export type UseActionStateFn<T = undefined> = (
  prevState: FormState<T>,
  formData: FormData,
  context?: ActionContext,
) => Promise<FormState<T>>;
