-- Wages paid every month are renamed from "recurring" to "monthly", so that they fit the new list
-- of wage_recurrence_v2, which also has "yearly".
-- In other words: "recurring" always meant every month.
ALTER TYPE "payroll"."wage_recurrence"
RENAME VALUE 'recurring' TO 'monthly';
