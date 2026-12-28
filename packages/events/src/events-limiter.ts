import type { JoinOrganizationArgs } from "@usenullish/nullish-schema/events";

const MAX_STREAMS = 1000;
const MAX_STREAMS_PER_USER = 5;
const RESERVATION_EXPIRES_MS = 16 * 60 * 1000;

type UserId = JoinOrganizationArgs["userId"];

export enum EventsReservationType {
  RESERVED = "reserved",
  LIMIT_REACHED = "limit_reached",
}

export interface EventsReservation {
  release: () => void;
}

export type EventsReservationResult =
  | { type: EventsReservationType.RESERVED; reservation: EventsReservation }
  | { type: EventsReservationType.LIMIT_REACHED };

interface Reserved {
  userId: UserId;
  reservedAt: ReturnType<typeof Date.now>;
}

// TODO: similar pattern as MailRateLimiter, refactor?
export class EventsLimiter {
  readonly #reserved = new Set<Reserved>();

  private constructor() {}

  static create(): EventsLimiter {
    return new this();
  }

  reserve({ userId }: Pick<Reserved, "userId">): EventsReservationResult {
    const now = Date.now();

    this.#deleteExpired({ now });

    const reservedByUser = [...this.#reserved].filter((reserved) => reserved.userId === userId);

    if (this.#reserved.size >= MAX_STREAMS || reservedByUser.length >= MAX_STREAMS_PER_USER) {
      return { type: EventsReservationType.LIMIT_REACHED };
    }

    const reserved: Reserved = { userId, reservedAt: now };
    this.#reserved.add(reserved);

    const release = () => {
      this.#reserved.delete(reserved);
    };

    return { type: EventsReservationType.RESERVED, reservation: { release } };
  }

  #deleteExpired({ now }: { now: Reserved["reservedAt"] }): void {
    [...this.#reserved]
      .filter(({ reservedAt }) => now - reservedAt >= RESERVATION_EXPIRES_MS)
      .forEach((expired) => this.#reserved.delete(expired));
  }
}
