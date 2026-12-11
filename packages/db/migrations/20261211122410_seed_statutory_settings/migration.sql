-- Seed the values set by law in Switzerland that apply to the employees, from Swissdec ELM 6.0.1
-- (Kap. 8.1.1 AHV-/ALV-Beitragspflicht), since the AHV 21 reform: retirees from the reference age of
-- 65, contributions owed from the 1st of January after the 17th birthday.
INSERT INTO
  payroll.statutory_settings (start_on, retirement_age, contribution_start_age)
VALUES
  ('2024-01-01', 65, 17);
