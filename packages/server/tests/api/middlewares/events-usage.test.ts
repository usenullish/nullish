import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { nonNullish, type Nullable } from "@usenullish/nullish-common";
import type { EventsReservation } from "@usenullish/nullish-events";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../../../src/api/types/api";
import { eventsUsageLimitMiddleware } from "../../../src/api/middlewares/events-usage";

const MAX_STREAMS_PER_USER = 5;

type Caller = ApiEnv["Variables"]["caller"];

describe("eventsUsageLimitMiddleware", () => {
  let userId: string;
  let reservations: EventsReservation[];

  const userCaller = (id: string): Caller => ({ type: "user", userId: id, user: { id } }) as Caller;

  const request = async ({
    caller = userCaller(userId),
    status = 200,
  }: {
    caller?: Nullable<Caller>;
    status?: 200 | 400 | 422 | 500;
  } = {}): Promise<Response> => {
    const app = new Hono<ApiEnv>();

    app.use("*", async (context, next) => {
      context.set("caller", caller);
      await next();
    });

    app.get("/events", eventsUsageLimitMiddleware, (context) => {
      const reservation =
        context.var.usage?.type === "events" ? context.var.usage.reservation : undefined;

      if (nonNullish(reservation)) {
        reservations.push(reservation);
      }

      return context.text("passed", status);
    });

    return await app.request("/events");
  };

  const requestTimes = async ({
    times,
    ...args
  }: { times: number } & NonNullable<Parameters<typeof request>[0]>): Promise<number[]> => {
    const statuses: number[] = [];

    for (const _ of Array.from({ length: times })) {
      statuses.push((await request(args)).status);
    }

    return statuses;
  };

  beforeEach(() => {
    userId = crypto.randomUUID();
    reservations = [];
  });

  afterEach(() => {
    reservations.forEach((reservation) => reservation.release());
  });

  test("lets the request through and passes the reservation on", async () => {
    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("passed");
    expect(reservations).toHaveLength(1);
  });

  test("answers 429 with a limited error once the user reaches the limit", async () => {
    expect(await requestTimes({ times: MAX_STREAMS_PER_USER })).toEqual(
      Array(MAX_STREAMS_PER_USER).fill(200),
    );

    const response = await request();

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "Too many requests. Try again later.",
      code: ErrorCode.LIMITED,
    });
    expect(reservations).toHaveLength(MAX_STREAMS_PER_USER);
  });

  test("does not count the streams of another user", async () => {
    await requestTimes({ times: MAX_STREAMS_PER_USER });

    const response = await request({ caller: userCaller(crypto.randomUUID()) });

    expect(response.status).toBe(200);
  });

  test("lets the user through again once a reservation is released", async () => {
    await requestTimes({ times: MAX_STREAMS_PER_USER });

    reservations[0]?.release();

    expect((await request()).status).toBe(200);
    expect((await request()).status).toBe(429);
  });

  test.each([400, 422, 500] as const)(
    "releases the reservation of a request answered with %p",
    async (status) => {
      await requestTimes({ times: MAX_STREAMS_PER_USER, status });

      expect((await request()).status).toBe(200);
    },
  );

  test("answers 401 without a session", async () => {
    const response = await request({ caller: null });

    expect(response.status).toBe(401);
    expect(reservations).toHaveLength(0);
  });

  test("answers 401 to an API key", async () => {
    const response = await request({ caller: { type: "api-key", userId } as Caller });

    expect(response.status).toBe(401);
    expect(reservations).toHaveLength(0);
  });
});
