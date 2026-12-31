import { describe, expect, test } from "bun:test";
import { Bexio } from "../../src/providers/bexio";

describe("Bexio", () => {
  test("keeps the default account types of the balances", () => {
    expect(Bexio.create().getBalancesFilter()).toBeNull();
  });

  describe("prepareClients", () => {
    const prepareClient = async ({ address }: { address: string }) => {
      const row = ["", "", "", "", "Company", "Muster AG", "", "", "", address, "8000", "Zürich"];

      const csv = [["Nr"], row]
        .map((cells) => cells.map((cell) => `"${cell}"`).join(","))
        .join("\n");

      const result = await Bexio.create().prepareClients({ bytes: new TextEncoder().encode(csv) });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result[0];
    };

    test.each([
      ["'Musterstrasse 24", "Musterstrasse", "24"],
      ["'Rue de l'Exemple 11a", "Rue de l'Exemple", "11a"],
      ["'Am Mustersteig 4 B", "Am Mustersteig", "4 B"],
    ])(
      "splits the street and the building number of %p",
      async (value, address, buildingNumber) => {
        expect(await prepareClient({ address: value })).toMatchObject({ address, buildingNumber });
      },
    );

    test.each([
      ["'Postfach 250", "Postfach 250"],
      ["'Case postale 12", "Case postale 12"],
      ["'Casella postale 12", "Casella postale 12"],
      ["'P.O. Box 12", "P.O. Box 12"],
      ["'5400 Example Avenue", "5400 Example Avenue"],
      ["'Strasse des 1. Muster 135", "Strasse des 1. Muster 135"],
      ["'Musterstrasse", "Musterstrasse"],
      ["'Musterstrasse 21\nPostfach 106", "Musterstrasse 21, Postfach 106"],
      ["'Building X\r\nMusterstrasse 27", "Building X, Musterstrasse 27"],
    ])("keeps %p in the address, on a single line", async (value, address) => {
      const client = await prepareClient({ address: value });

      expect(client?.address).toBe(address);
      expect(client?.buildingNumber).toBeUndefined();
    });

    test("returns no address for an empty cell", async () => {
      const client = await prepareClient({ address: "'" });

      expect(client?.address).toBeUndefined();
      expect(client?.buildingNumber).toBeUndefined();
    });
  });
});
