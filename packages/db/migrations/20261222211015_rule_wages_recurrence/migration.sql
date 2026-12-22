ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_wage_type_recurrence_fkey" FOREIGN KEY ("wage_type_id", "recurrence") REFERENCES "payroll"."wage_type_recurrences" ("wage_type_id", "recurrence");

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_one_time_single_day" CHECK (
  "recurrence" != 'one_time'
  OR (
    "end_on" IS NOT NULL
    AND "end_on" = "start_on"
  )
);
