-- Adds the securities and the long-term loans to the existing organizations.
-- An organization that already has the group 106 or 140 keeps it as is: it may book on it, and an
-- account with sub-accounts cannot be booked on.
DO $$
DECLARE
v_group_ids uuid[];
BEGIN
WITH inserted AS (
  INSERT INTO ledger.accounts (organization_id, parent_id, code, type)
  SELECT p.organization_id, p.id, t.code, t.type
  FROM (SELECT DISTINCT a.code, a.type, pa.code AS parent_code
        FROM templates.ledger_accounts a
          JOIN templates.ledger_accounts pa ON pa.id = a.parent_id
        WHERE a.code IN ('106', '140')) AS t
    JOIN ledger.accounts p ON p.code = t.parent_code AND p.type = t.type
  WHERE EXISTS (SELECT 1 FROM ledger.accounts c WHERE c.parent_id = p.id)
  ON CONFLICT (organization_id, code) DO NOTHING
  RETURNING id
)
SELECT array_agg(id) INTO v_group_ids FROM inserted;

INSERT INTO ledger.accounts (organization_id, parent_id, code, type)
SELECT p.organization_id, p.id, t.code, t.type
FROM (SELECT DISTINCT a.code, a.type, pa.code AS parent_code
      FROM templates.ledger_accounts a
        JOIN templates.ledger_accounts pa ON pa.id = a.parent_id
      WHERE pa.code IN ('106', '140')) AS t
  JOIN ledger.accounts p ON p.code = t.parent_code
WHERE p.id = ANY (v_group_ids)
ON CONFLICT (organization_id, code) DO NOTHING;
END;
$$;
