-- The aggregates of the accounts are computed by triggers. The ledger schema grants the users
-- every write on its tables, so they are taken back here: users can only read them.
REVOKE INSERT,
UPDATE,
DELETE ON ledger.account_aggregates
FROM
  authenticated_user;
