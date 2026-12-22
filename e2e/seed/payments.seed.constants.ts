export const PAYMENTS_SEED = {
  expiredTrialRecords: {
    employeeId: "a1b2c3d4-0000-4000-8000-000000000001",
    batchId: "a1b2c3d4-0000-4000-8000-000000000002",
    migrationId: "a1b2c3d4-0000-4000-8000-000000000003",
  },
  user: {
    name: "E2E Payments",
    email: "e2e-payments@example.com",
    password: "e2e-password",
  },
  members: [
    {
      name: "E2E Member One",
      email: "e2e-payments-member-1@example.com",
      password: "e2e-password",
    },
    {
      name: "E2E Member Two",
      email: "e2e-payments-member-2@example.com",
      password: "e2e-password",
    },
  ],
  employees: [
    { firstName: "Anna", lastName: "Employee One" },
    { firstName: "Beat", lastName: "Employee Two" },
    { firstName: "Carla", lastName: "Employee Three" },
    { firstName: "Daniel", lastName: "Employee Four" },
    { firstName: "Eva", lastName: "Employee Five" },
  ],
  organizations: {
    expiredTrial: { name: "E2E Expired Trial" },
    pastDue: { name: "E2E Past Due" },
    deleted: { name: "E2E Deleted" },
    endingSoon: { name: "E2E Ending Soon" },
    endingLater: { name: "E2E Ending Later" },
    membersLimit: { name: "E2E Members Limit" },
    employeesLimit: { name: "E2E Employees Limit" },
  },
} as const;
