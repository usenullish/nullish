import { data, type LoaderFunctionArgs } from "react-router";
import {
  isEmptyString,
  isNullish,
  notEmptyString,
  type Option,
  type Result,
} from "@usenullish/nullish-common";
import type * as z from "zod";
import { authCookieContext } from "~/context/middlewares/cookie";
import type { Cookie } from "~/lib/schemas/cookie";
import { type Common, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { ApiError } from "~/lib/api/_api";
import { QUERY_DEFAULT_PAGINATION } from "@usenullish/nullish-schema/db";

// React Router single-fetch param naming the loaders to run
const ROUTER_PARAMS = ["_routes"];

export abstract class Loader {
  readonly #context: string;

  protected constructor({ context }: { context: string }) {
    this.#context = context;
  }

  protected _unwrap<T>({
    errorFallbackMsg,
    result,
  }: {
    errorFallbackMsg: string;
    result: Result<T>;
  }): T {
    if (result.status === "error") {
      console.error(`[${this.#context}]`, result.err);

      const apiError = result.err instanceof ApiError ? result.err : undefined;
      const reason = apiError?.code !== ErrorCode.UNEXPECTED ? apiError?.reason : undefined;

      throw data({
        status: apiError?.status ?? 500,
        message: reason ?? errorFallbackMsg,
      });
    }

    return result.result;
  }
}

export abstract class ServerLoader extends Loader {
  protected constructor(args: { context: string }) {
    super(args);
  }

  protected async _load<T>({
    args: { context },
    errorFallbackMsg,
    loaderFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsg: string;
    loaderFn: (params: { cookie: Cookie }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    const cookie = context.get(authCookieContext);

    if (isNullish(cookie)) {
      return undefined;
    }

    const result = await loaderFn({ cookie });

    return this._unwrap({ result, errorFallbackMsg });
  }

  protected async _loadWithId<T>({
    args,
    errorFallbackMsgs: { load: errorFallbackMsg, missingId: errorMissingId },
    loaderWithIdFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsgs: { load: string; missingId: string };
    loaderWithIdFn: (params: { cookie: Cookie; id: string }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    const { id } = args.params;

    if (isEmptyString(id)) {
      this.#error({ status: 404, message: errorMissingId });
    }

    const loaderFn = async (rest: { cookie: Cookie }) => await loaderWithIdFn({ id, ...rest });

    return await this._load({
      args,
      loaderFn,
      errorFallbackMsg,
    });
  }

  protected async _loadListWithId<T, TFilters = never>({
    args: { request, ...rest },
    errorFallbackMsgs,
    defaultSort,
    defaultLimit,
    filtersSchema,
    loaderWithIdFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsgs: { load: string; missingId: string };
    defaultSort: Common["ListQuery"]["sort"];
    defaultLimit?: Common["ListQuery"]["pagination"]["limit"];
    filtersSchema?: z.ZodType<TFilters>;
    loaderWithIdFn: (params: {
      cookie: Cookie;
      id: string;
      query: Common["ListQuery"];
      filters: Option<TFilters>;
    }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    return await this._loadWithId({
      args: { request, ...rest },
      errorFallbackMsgs,
      loaderWithIdFn: async (params) => {
        const filters = this.#parseFilters({ request, filtersSchema });

        if (filters.status === "error") {
          this.#error({ status: 400, message: "Invalid filters" });
        }

        return await loaderWithIdFn({
          ...params,
          query: this.#parseQuery({ request, defaultSort, defaultLimit }),
          filters: filters.result,
        });
      },
    });
  }

  protected async _loadNested<T>({
    args,
    errorFallbackMsg,
    loaderWithOrgIdFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsg: string;
    loaderWithOrgIdFn: (params: { cookie: Cookie; orgId: string }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    const orgId = args.params["org-id"];

    // Layout guard redirect if no present
    if (isEmptyString(orgId)) {
      return undefined;
    }

    const loaderFn = async (rest: { cookie: Cookie }) =>
      await loaderWithOrgIdFn({ orgId, ...rest });

    return await this._load({
      args,
      loaderFn,
      errorFallbackMsg,
    });
  }

  protected async _loadListNested<T, TFilters = never>({
    args: { request, ...rest },
    errorFallbackMsg,
    defaultSort,
    filtersSchema,
    loaderWithOrgIdFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsg: string;
    defaultSort: Common["ListQuery"]["sort"];
    filtersSchema?: z.ZodType<TFilters>;
    loaderWithOrgIdFn: (params: {
      cookie: Cookie;
      orgId: string;
      query: Common["ListQuery"];
      filters: Option<TFilters>;
    }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    return await this._loadNested({
      args: { request, ...rest },
      errorFallbackMsg,
      loaderWithOrgIdFn: async (params) => {
        const filters = this.#parseFilters({ request, filtersSchema });

        if (filters.status === "error") {
          this.#error({ status: 400, message: "Invalid filters" });
        }

        return await loaderWithOrgIdFn({
          ...params,
          query: this.#parseQuery({ request, defaultSort }),
          filters: filters.result,
        });
      },
    });
  }

  protected async _loadNestedWithId<T>({
    args,
    errorFallbackMsgs: { load: errorFallbackMsg, missingId: errorMissingId },
    loaderWithIdsFn,
  }: {
    args: LoaderFunctionArgs;
    errorFallbackMsgs: { load: string; missingId: string };
    loaderWithIdsFn: (params: { cookie: Cookie; id: string }) => Promise<Result<T>>;
  }): Promise<Option<T>> {
    const orgId = args.params["org-id"];

    // Layout guard redirect if no present
    if (isEmptyString(orgId)) {
      return undefined;
    }

    const { id } = args.params;

    if (isEmptyString(id)) {
      this.#error({ status: 404, message: errorMissingId });
    }

    const loaderFn = async (rest: { cookie: Cookie }) => await loaderWithIdsFn({ id, ...rest });

    return await this._load({
      args,
      loaderFn,
      errorFallbackMsg,
    });
  }

  #parseQuery({
    request,
    defaultSort,
    defaultLimit = QUERY_DEFAULT_PAGINATION,
  }: {
    request: Request;
    defaultSort: Common["ListQuery"]["sort"];
    defaultLimit?: Common["ListQuery"]["pagination"]["limit"];
  }): Common["ListQuery"] {
    const { searchParams } = URL.parse(request.url) ?? {
      searchParams: undefined,
    };

    return CommonSchema.Query.ListQuerySchema.parse({
      limit: searchParams?.get("limit") ?? defaultLimit,
      offset: searchParams?.get("offset") ?? 0,
      sort: searchParams?.get("sort") ?? defaultSort.field,
      direction: searchParams?.get("direction") ?? defaultSort.direction,
    });
  }

  #parseFilters<TFilters>({
    request,
    filtersSchema,
  }: {
    request: Request;
    filtersSchema: Option<z.ZodType<TFilters>>;
  }): Result<Option<TFilters>> {
    if (isNullish(filtersSchema)) {
      return { status: "success", result: undefined };
    }

    const { searchParams } = URL.parse(request.url) ?? { searchParams: undefined };

    const params = Object.fromEntries(
      [...(searchParams?.entries() ?? [])].filter(
        ([key, value]) =>
          !ROUTER_PARAMS.includes(key) &&
          !CommonSchema.Query.ListQueryParamsSchema.keyof().validate(key) &&
          notEmptyString(value),
      ),
    );

    const { success, data, error } = filtersSchema.safeParse(params);

    return success ? { status: "success", result: data } : { status: "error", err: error };
  }

  #error({ status, message }: { status: number; message: string }): never {
    throw data(message, { status });
  }
}

export abstract class PublicServerLoader extends Loader {
  protected constructor(args: { context: string }) {
    super(args);
  }

  protected async _load<T>({
    errorFallbackMsg,
    loaderFn,
  }: {
    errorFallbackMsg: string;
    loaderFn: () => Promise<Result<T>>;
  }): Promise<T> {
    const result = await loaderFn();

    return this._unwrap({ result, errorFallbackMsg });
  }
}
