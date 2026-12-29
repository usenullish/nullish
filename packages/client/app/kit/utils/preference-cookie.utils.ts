import type * as z from "zod";
import { type Cookie, createCookie, type LoaderFunctionArgs } from "react-router";
import type { Option } from "@usenullish/nullish-common";

interface PreferenceCookieArgs<T> {
  name: string;
  schema: z.ZodType<T>;
}

export class PreferenceCookie<T> {
  readonly #cookie: Cookie;
  readonly #schema: z.ZodType<T>;

  private constructor({ name, schema }: PreferenceCookieArgs<T>) {
    this.#cookie = createCookie(name, {
      maxAge: 31_536_000, // a year
      path: "/",
      sameSite: "lax",
      secure: import.meta.env.PROD,
    });

    this.#schema = schema;
  }

  static create<T>(args: PreferenceCookieArgs<T>): PreferenceCookie<T> {
    return new this(args);
  }

  async read({ request }: Pick<LoaderFunctionArgs, "request">): Promise<Option<T>> {
    const value = await this.#cookie.parse(request.headers.get("Cookie"));
    return this.#schema.safeParse(value).data;
  }

  async save(value: T): Promise<void> {
    document.cookie = await this.#cookie.serialize(value);
  }
}
