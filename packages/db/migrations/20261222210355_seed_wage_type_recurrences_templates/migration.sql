-- The recurrences each wage type of the template allows, one row per recurrence.
--
-- Most wage types allow one:
-- - every month: a fixed amount, e.g. 1000 the monthly salary;
-- - one time: an amount that changes or comes now and then, e.g. 1060 the extra hours.
--
-- A few allow two:
-- - 1005 hourly wage and 1900 free meals: every month or one time;
-- - 1200 and 1205 13th and 14th salary: every year, or one time for the share of someone joining or leaving;
-- - 1500 board fee, 1977 and 1978 pillar 3: every month or every year.
--
-- The system wage types (e.g. 5010 AHV) are calculated by the payroll and allow none.
INSERT INTO
  templates.wage_type_recurrences (wage_type_id, recurrence)
SELECT
  w.id,
  r.recurrence::payroll.wage_recurrence_v2
FROM
  templates.wage_types w
  JOIN (
    VALUES
      ('1000', 'monthly'),
      ('1001', 'one_time'),
      ('1005', 'monthly'),
      ('1005', 'one_time'),
      ('1010', 'one_time'),
      ('1015', 'one_time'),
      ('1018', 'one_time'),
      ('1020', 'one_time'),
      ('1030', 'monthly'),
      ('1031', 'monthly'),
      ('1033', 'monthly'),
      ('1050', 'monthly'),
      ('1055', 'monthly'),
      ('1060', 'one_time'),
      ('1061', 'one_time'),
      ('1065', 'one_time'),
      ('1070', 'one_time'),
      ('1071', 'one_time'),
      ('1073', 'one_time'),
      ('1075', 'one_time'),
      ('1076', 'one_time'),
      ('1160', 'one_time'),
      ('1161', 'one_time'),
      ('1166', 'one_time'),
      ('1200', 'yearly'),
      ('1200', 'one_time'),
      ('1201', 'one_time'),
      ('1203', 'one_time'),
      ('1204', 'one_time'),
      ('1205', 'yearly'),
      ('1205', 'one_time'),
      ('1210', 'one_time'),
      ('1211', 'one_time'),
      ('1218', 'one_time'),
      ('1230', 'one_time'),
      ('1231', 'one_time'),
      ('1300', 'one_time'),
      ('1301', 'one_time'),
      ('1302', 'one_time'),
      ('1400', 'one_time'),
      ('1401', 'one_time'),
      ('1500', 'monthly'),
      ('1500', 'yearly'),
      ('1501', 'one_time'),
      ('1503', 'one_time'),
      ('1510', 'one_time'),
      ('1900', 'monthly'),
      ('1900', 'one_time'),
      ('1901', 'monthly'),
      ('1902', 'monthly'),
      ('1910', 'monthly'),
      ('1955', 'one_time'),
      ('1960', 'one_time'),
      ('1961', 'one_time'),
      ('1962', 'one_time'),
      ('1971', 'monthly'),
      ('1972', 'monthly'),
      ('1973', 'one_time'),
      ('1974', 'monthly'),
      ('1975', 'monthly'),
      ('1976', 'monthly'),
      ('1977', 'monthly'),
      ('1977', 'yearly'),
      ('1978', 'monthly'),
      ('1978', 'yearly'),
      ('1979', 'monthly'),
      ('1980', 'one_time'),
      ('2000', 'one_time'),
      ('2001', 'one_time'),
      ('2002', 'one_time'),
      ('2030', 'one_time'),
      ('2035', 'one_time'),
      ('2050', 'one_time'),
      ('3000', 'monthly'),
      ('3010', 'monthly'),
      ('3034', 'one_time'),
      ('3035', 'one_time'),
      ('5052', 'one_time'),
      ('5060', 'monthly'),
      ('5150', 'monthly'),
      ('5200', 'monthly'),
      ('5210', 'monthly'),
      ('5212', 'monthly'),
      ('5214', 'one_time'),
      ('6000', 'one_time'),
      ('6001', 'one_time'),
      ('6002', 'one_time'),
      ('6010', 'one_time'),
      ('6030', 'one_time'),
      ('6040', 'monthly'),
      ('6050', 'monthly'),
      ('6070', 'monthly')
  ) AS r (wage_type_code, recurrence) ON r.wage_type_code = w.code;
