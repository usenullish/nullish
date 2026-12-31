import { describe, expect, test } from "bun:test";
import {
  DefaultTemplateLanguage,
  InvoiceLineType,
  InvoiceStatus,
  PayslipStatus,
  SALARY_CERTIFICATE_KIND_BOXES,
  SalaryCertificateBox,
  SalaryCertificateStatus,
} from "@usenullish/nullish-schema/db";
import { PDF_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import {
  InvoiceTemplateDataSchema,
  PayslipTemplateDataSchema,
  type SalaryCertificateTemplateData,
  SalaryCertificateTemplateDataSchema,
} from "../../src/documents/schemas";
import {
  PDF_INVOICES_TEMPLATES,
  PDF_PAYSLIPS_TEMPLATES,
  PDF_SALARY_CERTIFICATES_TEMPLATES,
} from "../../src/documents/templates";
import { renderHtmlTemplate } from "../../src/render";

const data = InvoiceTemplateDataSchema.parse({
  nullish: {
    organization: {
      name: "Acme Inc.",
      careOf: null,
      address: "1 Main Street",
      buildingNumber: null,
      postalCode: "10001",
      city: "New York",
      email: "hello@acme.test",
      phone: "+12125550100",
      website: "https://acme.test",
      country: { code: "US", name: "United States" },
      iban: "CH93 0076 2011 6238 5295 7",
      vatNumber: "CHE-123.456.789 MWST",
    },
    client: {
      name: "Client LLC",
      careOf: "c/o Jane Doe",
      address: "2 Side Street",
      buildingNumber: null,
      postalCode: "8001",
      city: "Zürich",
      country: { code: "CH", name: "Switzerland" },
    },
    invoice: {
      number: "42",
      status: InvoiceStatus.OPEN,
      issueOn: "March 1, 2026",
      dueOn: "March 31, 2026",
      currency: "USD",
      roundingDifference: null,
      subtotal: "USD 1,000.00",
      vat: "USD 81.00",
      vatRate: "8.1 %",
      total: "USD 1,081.00",
    },
    lines: [
      {
        type: InvoiceLineType.ITEM,
        description: "Consulting",
        quantity: "2.5",
        unitPrice: "USD 12.50",
        amount: "USD 31.25",
      },
      {
        type: InvoiceLineType.DISCOUNT,
        description: "Loyalty",
        quantity: "1",
        unitPrice: "USD 5.00",
        amount: "-USD 5.00",
      },
    ],
    qrBill: '<svg data-qr-bill="true"></svg>',
  },
});

const minimalData = InvoiceTemplateDataSchema.parse({
  nullish: {
    organization: {
      name: "Acme Inc.",
      careOf: null,
      address: null,
      buildingNumber: null,
      postalCode: null,
      city: null,
      email: null,
      phone: null,
      website: null,
      country: null,
      iban: null,
      vatNumber: null,
    },
    client: {
      name: "Client LLC",
      careOf: null,
      address: null,
      buildingNumber: null,
      postalCode: null,
      city: null,
      country: null,
    },
    invoice: {
      number: null,
      status: InvoiceStatus.DRAFT,
      issueOn: "March 1, 2026",
      dueOn: null,
      currency: "USD",
      roundingDifference: null,
      subtotal: "USD 0.00",
      vat: null,
      vatRate: null,
      total: "USD 0.00",
    },
    lines: [],
  },
});

describe("PDF_INVOICES_TEMPLATES", () => {
  test("has a template for each default language", () => {
    expect(Object.keys(PDF_INVOICES_TEMPLATES).sort()).toEqual(
      Object.values(DefaultTemplateLanguage).sort(),
    );
  });

  describe.each(Object.values(DefaultTemplateLanguage))("%s", (language) => {
    const template = PDF_INVOICES_TEMPLATES[language];

    test("is an HTML document in its language", () => {
      expect(template).toContain(`<html lang="${language}"`);
    });

    test("renders the invoice", async () => {
      const html = await renderHtmlTemplate({ template, data });

      expect(html).toContain("Acme Inc.");
      expect(html).toContain("Client LLC");
      expect(html).toContain("Consulting");
      expect(html).toContain("USD 1,081.00");
      expect(html).toContain('<svg data-qr-bill="true"></svg>');
    });

    test("renders a draft without optional data", async () => {
      const html = await renderHtmlTemplate({ template, data: minimalData });

      expect(html).toContain("Acme Inc.");
      expect(html).not.toContain("data-qr-bill");
    });
  });
});

const DRAFT_WATERMARKS = {
  [DefaultTemplateLanguage.DE]: "Entwurf",
  [DefaultTemplateLanguage.EN]: "Draft",
  [DefaultTemplateLanguage.FR]: "Brouillon",
  [DefaultTemplateLanguage.IT]: "Bozza",
};

const minimalCertificate = {
  employee: {
    firstName: "Anne",
    lastName: "Muster",
    socialInsuranceNumber: null,
    careOf: null,
    address: null,
    buildingNumber: null,
    postalCode: "8001",
    city: "Zürich",
    country: null,
    bornOn: "31.05.1990",
  },
  year: 2026,
  status: SalaryCertificateStatus.DRAFT,
  startOn: "01.03.2026",
  endOn: "31.12.2026",
  issuedOn: "15.01.2027",
  freeTransport: false,
  canteenMeals: false,
  standardExpenses: false,
  boxes: Object.fromEntries(Object.values(SalaryCertificateBox).map((box) => [box, null])),
  kinds: Object.fromEntries(SALARY_CERTIFICATE_KIND_BOXES.map((box) => [box, null])),
  grossSalary: "0",
  netSalary: "0",
  otherBenefits: null,
  remarks: null,
};

const certificate = {
  ...minimalCertificate,
  employee: { ...minimalCertificate.employee, socialInsuranceNumber: "756.1234.5678.97" },
  status: SalaryCertificateStatus.ISSUED,
  boxes: Object.fromEntries(
    Object.values(SalaryCertificateBox).map((box) => [box, `amount-${box}`]),
  ),
  kinds: Object.fromEntries(SALARY_CERTIFICATE_KIND_BOXES.map((box) => [box, `kind-${box}`])),
  grossSalary: "gross-salary",
  netSalary: "net-salary",
  otherBenefits: "Staff discount",
  remarks: "Part-time",
};

const toSalaryCertificatesData = ({
  certificates,
  firstName = "Petra",
}: {
  certificates: (typeof minimalCertificate | typeof certificate)[];
  firstName?: SalaryCertificateTemplateData["nullish"]["contact"]["firstName"];
}) =>
  SalaryCertificateTemplateDataSchema.parse({
    nullish: {
      organization: {
        name: "Acme Inc.",
        careOf: null,
        address: null,
        buildingNumber: null,
        postalCode: null,
        city: null,
        country: null,
      },
      contact: { firstName, lastName: "Meier", phone: "+41440000000" },
      certificates,
    },
  });

describe("PDF_SALARY_CERTIFICATES_TEMPLATES", () => {
  test("has a template for each default language", () => {
    expect(Object.keys(PDF_SALARY_CERTIFICATES_TEMPLATES).sort()).toEqual(
      Object.values(DefaultTemplateLanguage).sort(),
    );
  });

  describe.each(Object.values(DefaultTemplateLanguage))("%s", (language) => {
    const template = PDF_SALARY_CERTIFICATES_TEMPLATES[language];

    const render = (
      certificates: Parameters<typeof toSalaryCertificatesData>[0]["certificates"],
    ) => renderHtmlTemplate({ template, data: toSalaryCertificatesData({ certificates }) });

    test("is an HTML document in its language", () => {
      expect(template).toContain(`<html lang="${language}"`);
    });

    test("renders every amount, kind and text of an issued certificate", async () => {
      const html = await render([certificate]);

      for (const box of Object.values(SalaryCertificateBox)) {
        expect(html).toContain(`>amount-${box}<`);
      }

      for (const box of SALARY_CERTIFICATE_KIND_BOXES) {
        expect(html).toContain(`>kind-${box}<`);
      }

      expect(html).toContain("Acme Inc.");
      expect(html).toContain("Anne Muster");
      expect(html).toContain("756.1234.5678.97");
      expect(html).toContain(">gross-salary<");
      expect(html).toContain(">net-salary<");
      expect(html).toContain("Staff discount");
      expect(html).toContain("Part-time");
    });

    test("renders the name and the phone of the contact", async () => {
      const html = await render([certificate]);

      expect(html).toContain(">Petra Meier, +41440000000<");
    });

    test("renders a contact without first name", async () => {
      const html = await renderHtmlTemplate({
        template,
        data: toSalaryCertificatesData({ certificates: [certificate], firstName: null }),
      });

      expect(html).toContain(">Meier, +41440000000<");
      expect(html).not.toContain("null");
    });

    test("renders the issue date without watermark on an issued certificate", async () => {
      const html = await render([certificate]);

      expect(html).toContain("15.01.2027");
      expect(html).not.toContain(`>${DRAFT_WATERMARKS[language]}<`);
    });

    test("renders the watermark without issue date on a draft without optional data", async () => {
      const html = await render([minimalCertificate]);

      expect(html).toContain(`>${DRAFT_WATERMARKS[language]}<`);
      expect(html).not.toContain("15.01.2027");
    });

    test("renders one page per certificate", async () => {
      const html = await render([certificate, minimalCertificate]);

      expect(html.match(/<article/g)).toHaveLength(2);
    });
  });
});

const toPayslip = (status: PayslipStatus) => ({
      employee: {
        firstName: "Anne",
        lastName: "Muster",
        socialInsuranceNumber: "756.1234.5678.97",
        careOf: null,
        address: null,
        buildingNumber: null,
        postalCode: "8001",
        city: "Zürich",
        country: null,
        iban: "CH93 0076 2011 6238 5295 7",
      },
        status,
        month: "March 2026",
        startOn: "01.03.2026",
        endOn: "31.03.2026",
        currency: "CHF",
        gross: "gross-amount",
        totalDeductions: "total-deductions",
        net: "net-amount",
        toPay: "to-pay",
      lines: [
        { name: "Monthly salary", quantity: "1", unitPrice: "line-price", amount: "line-amount" },
      ],
      deductions: [
        { name: "AHV", base: "ahv-base", rate: "5.3 %", amount: "ahv-amount" },
        { name: "BVG", base: null, rate: null, amount: "bvg-amount" },
      ],
      otherLines: [
        { name: "Travel", quantity: "1", unitPrice: "travel-price", amount: "travel-amount" },
      ],
});

const toPayslipData = (statuses: PayslipStatus[]) =>
  PayslipTemplateDataSchema.parse({
    nullish: {
      organization: {
        name: "Acme Inc.",
        careOf: null,
        address: null,
        buildingNumber: null,
        postalCode: null,
        city: null,
        country: null,
        email: null,
        phone: null,
        website: null,
      },
      payslips: statuses.map(toPayslip),
    },
  });

describe("PDF_PAYSLIPS_TEMPLATES", () => {
  test("has a template for each default language", () => {
    expect(Object.keys(PDF_PAYSLIPS_TEMPLATES).sort()).toEqual(
      Object.values(DefaultTemplateLanguage).sort(),
    );
  });

  describe.each(Object.values(DefaultTemplateLanguage))("%s", (language) => {
    const template = PDF_PAYSLIPS_TEMPLATES[language];

    test("is an HTML document in its language", () => {
      expect(template).toContain(`<html lang="${language}"`);
    });

    test("renders an issued payslip without watermark", async () => {
      const html = await renderHtmlTemplate({
        template,
        data: toPayslipData([PayslipStatus.ISSUED]),
      });

      for (const text of [
        "Acme Inc.",
        "Muster",
        "756.1234.5678.97",
        "CH93 0076 2011 6238 5295 7",
        "March 2026",
        "line-amount",
        "ahv-base",
        "5.3 %",
        "ahv-amount",
        "bvg-amount",
        "travel-amount",
        "gross-amount",
        "total-deductions",
        "net-amount",
        "to-pay",
      ]) {
        expect(html).toContain(text);
      }

      expect(html).not.toContain("null");
      expect(html).not.toContain(`>${DRAFT_WATERMARKS[language]}<`);
    });

    test("renders the watermark on a draft", async () => {
      const html = await renderHtmlTemplate({
        template,
        data: toPayslipData([PayslipStatus.DRAFT]),
      });

      expect(html).toContain(`>${DRAFT_WATERMARKS[language]}<`);
    });

    test("renders the dates of a payslip without month", async () => {
      const data = toPayslipData([PayslipStatus.ISSUED]);

      const html = await renderHtmlTemplate({
        template,
        data: {
          nullish: {
            ...data.nullish,
            payslips: data.nullish.payslips.map((payslip) => ({ ...payslip, month: null })),
          },
        },
      });

      expect(html).toContain("01.03.2026");
      expect(html).toContain("31.03.2026");
    });

    test("renders one page per payslip", async () => {
      const html = await renderHtmlTemplate({
        template,
        data: toPayslipData([PayslipStatus.ISSUED, PayslipStatus.DRAFT]),
      });

      expect(html.match(/<article/g)).toHaveLength(2);
    });

    test(`renders ${PDF_PAYSLIPS_MAX} payslips of 40 lines within the limits`, async () => {
      const data = toPayslipData(
        Array.from({ length: PDF_PAYSLIPS_MAX }, () => PayslipStatus.ISSUED),
      );

      const repeat = <T>(lines: T[]): T[] => Array.from({ length: 10 }, () => lines).flat();

      const html = await renderHtmlTemplate({
        template,
        data: {
          nullish: {
            ...data.nullish,
            payslips: data.nullish.payslips.map((payslip) => ({
              ...payslip,
              lines: repeat(payslip.lines),
              deductions: repeat(payslip.deductions),
              otherLines: repeat(payslip.otherLines),
            })),
          },
        },
      });

      expect(html.match(/<article/g)).toHaveLength(PDF_PAYSLIPS_MAX);
    });
  });
});
