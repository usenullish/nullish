import { OrganizationContribution } from "@usenullish/nullish-schema/db";

export type MockContract = {
  id: string;
  contribution: OrganizationContribution;
  insurance: string;
  code: string;
  employeeRate: number;
  employerRate: number;
};

export type MockEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  position: string;
};

export type MockPensionAmount = {
  employee: number;
  employer: number;
};

export const MOCK_CONTRACTS: MockContract[] = [
  {
    id: "fak",
    contribution: OrganizationContribution.FAMILY_ALLOWANCE,
    insurance: "FAK",
    code: "",
    employeeRate: 0,
    employerRate: 1.2,
  },
  {
    id: "buv-a1",
    contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
    insurance: "BU",
    code: "A1",
    employeeRate: 0,
    employerRate: 0.175,
  },
  {
    id: "nbuv-a1",
    contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
    insurance: "NBU",
    code: "A1",
    employeeRate: 1.2,
    employerRate: 0,
  },
  {
    id: "nbuv-a2",
    contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
    insurance: "NBU",
    code: "A2",
    employeeRate: 0,
    employerRate: 1.2,
  },
  {
    id: "ktg-a1",
    contribution: OrganizationContribution.SICKNESS_INSURANCE,
    insurance: "KTG",
    code: "A1",
    employeeRate: 0.5,
    employerRate: 0.5,
  },
  {
    id: "ktg-b1",
    contribution: OrganizationContribution.SICKNESS_INSURANCE,
    insurance: "KTG",
    code: "B1",
    employeeRate: 0.6,
    employerRate: 0.6,
  },
  {
    id: "uvgz-a1",
    contribution: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
    insurance: "UVGZ",
    code: "A1",
    employeeRate: 0.3,
    employerRate: 0.3,
  },
];

export const MOCK_EMPLOYEES: MockEmployee[] = [
  { id: "e1", firstName: "Anna", lastName: "Keller", position: "Design" },
  { id: "e2", firstName: "Luca", lastName: "Brunner", position: "Engineering" },
  { id: "e3", firstName: "Sofia", lastName: "Meier", position: "Engineering" },
  { id: "e4", firstName: "Noah", lastName: "Fischer", position: "Sales" },
  { id: "e5", firstName: "Mia", lastName: "Weber", position: "Support" },
  { id: "e6", firstName: "Elias", lastName: "Schneider", position: "Management" },
  { id: "e7", firstName: "Lea", lastName: "Huber", position: "Design" },
  { id: "e8", firstName: "Leon", lastName: "Baumann", position: "Engineering" },
  { id: "e9", firstName: "Emma", lastName: "Graf", position: "Finance" },
  { id: "e10", firstName: "Jonas", lastName: "Frei", position: "Support" },
  { id: "e11", firstName: "Lara", lastName: "Moser", position: "Sales" },
  { id: "e12", firstName: "Nico", lastName: "Steiner", position: "Management" },
];

export const MOCK_INSURED: string[] = MOCK_EMPLOYEES.flatMap(({ id, position }) => [
  `${id}:fak`,
  `${id}:buv-a1`,
  `${id}:nbuv-a1`,
  position === "Management" ? `${id}:ktg-b1` : `${id}:ktg-a1`,
]);

export const MOCK_PENSION_AMOUNTS: Record<string, MockPensionAmount> = {
  e1: { employee: 310, employer: 310 },
  e2: { employee: 420, employer: 460 },
  e3: { employee: 385, employer: 385 },
  e4: { employee: 290, employer: 320 },
  e6: { employee: 610, employer: 700 },
  e8: { employee: 405, employer: 405 },
  e9: { employee: 350, employer: 380 },
  e12: { employee: 580, employer: 640 },
};
