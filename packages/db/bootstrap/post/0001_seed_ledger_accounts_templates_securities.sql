-- Adds the securities (106, 140) and the long-term loans (1440) to the chart templates.
INSERT INTO
  templates.ledger_accounts (legal_form, parent_id, code, type)
SELECT
  p.legal_form,
  p.id,
  a.code,
  'asset'::ledger.account_type
FROM
  (
    VALUES
      ('106', '10'),
      ('140', '14')
  ) AS a (code, parent_code)
  JOIN templates.ledger_accounts p ON p.code = a.parent_code;

INSERT INTO
  templates.ledger_accounts (legal_form, parent_id, code, type)
SELECT
  p.legal_form,
  p.id,
  a.code,
  'asset'::ledger.account_type
FROM
  (
    VALUES
      ('1060', '106'),
      ('1069', '106'),
      ('1400', '140'),
      ('1409', '140'),
      ('1440', '140')
  ) AS a (code, parent_code)
  JOIN templates.ledger_accounts p ON p.code = a.parent_code;
