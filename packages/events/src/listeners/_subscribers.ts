import type { JoinOrganizationArgs } from "@usenullish/nullish-schema/events";

interface Subscriber extends JoinOrganizationArgs {
  controller: AbortController;
}

export class Subscribers {
  readonly #subscribers = new Set<Subscriber>();

  private constructor() {}

  static create(): Subscribers {
    return new this();
  }

  add(args: JoinOrganizationArgs): Subscriber {
    const subscriber = { ...args, controller: new AbortController() };

    this.#subscribers.add(subscriber);

    return subscriber;
  }

  remove(subscriber: Subscriber): void {
    this.#subscribers.delete(subscriber);
  }

  disconnect({ channel, userId }: JoinOrganizationArgs): void {
    [...this.#subscribers]
      .filter((subscriber) => subscriber.channel === channel && subscriber.userId === userId)
      .forEach(({ controller }) => controller.abort());
  }
}
