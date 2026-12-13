import { OrganizationContribution } from "@usenullish/nullish-schema/db";

export type MockContract = {
  id: string;
  contribution: OrganizationContribution;
  insurance: string;
  code: string;
  employeeRate: number;
  employerRate: number;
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
