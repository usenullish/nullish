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

// We use a different shape than React (UseActionStateFn) that way components can
// forward all the arguments at once, with fewer chances of forgetting the context,
// and each action only picks those it needs.
export interface FormActionArgs<T = undefined> {
  prevState: FormState<T>;
  formData: FormData;
  context?: ActionContext;
}

export type FormAction<T = undefined> = (args: FormActionArgs<T>) => Promise<FormState<T>>;

export type UseActionStateFn<T = undefined> = (
  prevState: FormState<T>,
  formData: FormData,
) => Promise<FormState<T>>;
