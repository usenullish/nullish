import { describe, expect, test } from "bun:test";
import { loadLexiconLanguage } from "../../src/i18n";

describe("loadLexiconLanguage", () => {
  test.each([
    {
      lang: "en",
      account: "Assets",
      wageType: "Monthly salary",
      pension: "Occupational pension (BVG)",
    },
    {
      lang: "fr",
      account: "Actifs",
      wageType: "Salaire mensuel",
      pension: "Prévoyance professionnelle (LPP)",
    },
    {
      lang: "de",
      account: "Aktiven",
      wageType: "Monatslohn",
      pension: "Berufliche Vorsorge (BVG)",
    },
    {
      lang: "it",
      account: "Attivi",
      wageType: "Salario mensile",
      pension: "Previdenza professionale (LPP)",
    },
  ] as const)("loads the names in $lang", async ({ lang, account, wageType, pension }) => {
    const { ledger, payroll } = await loadLexiconLanguage({ lang });

    expect(ledger.accounts["1"]).toBe(account);
    expect(payroll.wage_types["1000"]).toBe(wageType);
    expect(payroll.contributions.occupational_pension).toBe(pension);
  });
});
