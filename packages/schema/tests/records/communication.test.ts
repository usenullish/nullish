import { describe, expect, test } from "bun:test";
import { CommunicationSchema } from "../../src/records/schemas/_communication";

const { website } = CommunicationSchema.shape;

describe("CommunicationSchema website", () => {
  test.each([["https://fluster.io"], ["https://www.fluster.io"], [null]])("accepts %p", (value) => {
    expect(website.safeParse(value).success).toBeTrue();
  });

  test.each([["http://fluster.io"], ["HTTP://fluster.io"], ["ftp://fluster.io"], ["fluster.io"]])(
    "rejects %p",
    (value) => {
      expect(website.safeParse(value).success).toBeFalse();
    },
  );
});
