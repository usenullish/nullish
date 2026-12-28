import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test";
import { EventsLimiter, type EventsReservation, EventsReservationType } from "../src";

const MAX_STREAMS = 1000;
const MAX_STREAMS_PER_USER = 5;
const RESERVATION_EXPIRES_MS = 16 * 60 * 1000;

const START = new Date("2026-12-28T08:00:00Z").getTime();

const USER_ID = "user-1";
const OTHER_USER_ID = "user-2";

const LIMIT_REACHED = { type: EventsReservationType.LIMIT_REACHED } as const;

describe("EventsLimiter", () => {
  let limiter: EventsLimiter;

  const travel = ({ ms }: { ms: number }) => setSystemTime(new Date(START + ms));

  const reserve = ({ userId = USER_ID }: { userId?: string } = {}): EventsReservation => {
    const result = limiter.reserve({ userId });

    if (result.type === EventsReservationType.LIMIT_REACHED) {
      throw new Error("Limit reached");
    }

    return result.reservation;
  };

  const reserveTimes = ({ userId, times }: { userId?: string; times: number }) =>
    Array.from({ length: times }, () => reserve({ userId }));

  beforeEach(() => {
    setSystemTime(new Date(START));
    limiter = EventsLimiter.create();
  });

  afterEach(() => {
    setSystemTime();
  });

  describe("per user", () => {
    test("reserves up to the maximum", () => {
      expect(reserveTimes({ times: MAX_STREAMS_PER_USER })).toHaveLength(MAX_STREAMS_PER_USER);
    });

    test("reaches the limit beyond the maximum", () => {
      reserveTimes({ times: MAX_STREAMS_PER_USER });

      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });

    test("does not count the streams of another user", () => {
      reserveTimes({ times: MAX_STREAMS_PER_USER });

      expect(limiter.reserve({ userId: OTHER_USER_ID }).type).toBe(EventsReservationType.RESERVED);
    });
  });

  describe("in total", () => {
    test("reaches the limit for every user", () => {
      Array.from({ length: MAX_STREAMS / MAX_STREAMS_PER_USER }, (_, index) =>
        reserveTimes({ userId: `user-total-${index}`, times: MAX_STREAMS_PER_USER }),
      );

      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });

    test("reserves again once a stream of any user is released", () => {
      const [first] = Array.from({ length: MAX_STREAMS }, (_, index) =>
        reserve({ userId: `user-total-${index}` }),
      );

      first?.release();

      expect(limiter.reserve({ userId: USER_ID }).type).toBe(EventsReservationType.RESERVED);
      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });
  });

  describe("release", () => {
    test("frees a place", () => {
      const [first] = reserveTimes({ times: MAX_STREAMS_PER_USER });

      first?.release();

      expect(limiter.reserve({ userId: USER_ID }).type).toBe(EventsReservationType.RESERVED);
    });

    test("frees a single place when called twice", () => {
      const [first] = reserveTimes({ times: MAX_STREAMS_PER_USER });

      first?.release();
      first?.release();

      expect(limiter.reserve({ userId: USER_ID }).type).toBe(EventsReservationType.RESERVED);
      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });
  });

  describe("expiration", () => {
    test("keeps a place until it expires", () => {
      reserveTimes({ times: MAX_STREAMS_PER_USER });

      travel({ ms: RESERVATION_EXPIRES_MS - 1 });

      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });

    test("frees a place never released once it expires", () => {
      reserveTimes({ times: MAX_STREAMS_PER_USER });

      travel({ ms: RESERVATION_EXPIRES_MS });

      expect(reserveTimes({ times: MAX_STREAMS_PER_USER })).toHaveLength(MAX_STREAMS_PER_USER);
    });

    test("does not free the place of another stream when an expired one is released", () => {
      const [expired] = reserveTimes({ times: MAX_STREAMS_PER_USER });

      travel({ ms: RESERVATION_EXPIRES_MS });
      reserveTimes({ times: MAX_STREAMS_PER_USER });

      expired?.release();

      expect(limiter.reserve({ userId: USER_ID })).toEqual(LIMIT_REACHED);
    });
  });
});
