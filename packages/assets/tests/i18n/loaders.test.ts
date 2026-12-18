import { describe, expect, test } from "bun:test";
import { loadSharedLanguage } from "../../src/i18n";

describe("loadSharedLanguage", () => {
  test.each([
    { lang: "en", account: "Assets", wageType: "Monthly salary" },
    { lang: "fr", account: "Actifs", wageType: "Salaire mensuel" },
    { lang: "de", account: "Aktiven", wageType: "Monatslohn" },
    { lang: "it", account: "Attivi", wageType: "Salario mensile" },
  ] as const)("loads the names in $lang", async ({ lang, account, wageType }) => {
    const { ledger, payroll } = await loadSharedLanguage({ lang });

    expect(ledger.accounts["1"]).toBe(account);
    expect(payroll.wage_types["1000"]).toBe(wageType);
  });
});
