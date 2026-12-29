import { beforeEach, describe, expect, test } from "bun:test";
import { Subscribers } from "../../src/listeners/_subscribers";

const CHANNEL = "11111111-1111-4111-8111-111111111111";
const OTHER_CHANNEL = "22222222-2222-4222-8222-222222222222";

const USER_ID = "user-1";
const OTHER_USER_ID = "user-2";

describe("Subscribers", () => {
  let subscribers: Subscribers;

  beforeEach(() => {
    subscribers = Subscribers.create();
  });

  test("disconnects every subscriber of the user on the channel", () => {
    const first = subscribers.add({ channel: CHANNEL, userId: USER_ID });
    const second = subscribers.add({ channel: CHANNEL, userId: USER_ID });

    subscribers.disconnect({ channel: CHANNEL, userId: USER_ID });

    expect(first.controller.signal.aborted).toBeTrue();
    expect(second.controller.signal.aborted).toBeTrue();
  });

  test.each([
    { name: "another user", channel: CHANNEL, userId: OTHER_USER_ID },
    { name: "another channel", channel: OTHER_CHANNEL, userId: USER_ID },
  ])("keeps the subscribers of $name", ({ channel, userId }) => {
    const { controller } = subscribers.add({ channel, userId });

    subscribers.disconnect({ channel: CHANNEL, userId: USER_ID });

    expect(controller.signal.aborted).toBeFalse();
  });

  test("forgets a removed subscriber only", () => {
    const removed = subscribers.add({ channel: CHANNEL, userId: USER_ID });
    const stayed = subscribers.add({ channel: CHANNEL, userId: USER_ID });

    subscribers.remove(removed);
    subscribers.disconnect({ channel: CHANNEL, userId: USER_ID });

    expect(removed.controller.signal.aborted).toBeFalse();
    expect(stayed.controller.signal.aborted).toBeTrue();
  });
});
