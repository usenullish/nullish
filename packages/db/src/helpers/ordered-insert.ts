export const withOrderedValue = <T>({
  value,
  createdAt,
  index,
}: {
  value: T;
  createdAt: Date;
  index: number;
}): T & { createdAt: Date } => ({
  ...value,
  createdAt: new Date(createdAt.getTime() + index),
});

// We use created_at + index to keep a given order among rows inserted in the same transaction, which
// would otherwise share the same creation date (e.g. invoice lines, journal postings, payslip lines).
// One could argue a position column would solve this better: this is kind of a workaround, we might
// revisit it later.
export const withOrderedInsert = <T>({
  values,
  createdAt,
}: {
  values: T[];
  createdAt: Date;
}): (T & { createdAt: Date })[] =>
  values.map((value, index) => withOrderedValue({ value, createdAt, index }));
