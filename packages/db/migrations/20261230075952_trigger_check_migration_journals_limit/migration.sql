-- A migration has at most 50 journals. Capped to prevent abuse.
CREATE OR REPLACE FUNCTION migration.check_migration_journals_limit () RETURNS TRIGGER AS $$
DECLARE
  inserted_migration_id UUID;
BEGIN
  FOR inserted_migration_id IN SELECT DISTINCT migration_id FROM inserted_datasets WHERE type = 'journal' ORDER BY migration_id LOOP
    -- Inserts on the same migration wait for each other until the transaction ends,
    -- so that the count includes the journals another transaction has just added.
    PERFORM pg_advisory_xact_lock(hashtextextended('migration.datasets.migration:' || inserted_migration_id::text, 0));

    IF (SELECT COUNT(*) FROM migration.datasets WHERE migration_id = inserted_migration_id AND type = 'journal') > 50 THEN
      RAISE EXCEPTION 'Migration % cannot have more than 50 journals', inserted_migration_id
        USING ERRCODE = 'R0001';
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_migration_journals_limit
AFTER INSERT ON migration.datasets REFERENCING NEW TABLE AS inserted_datasets FOR EACH STATEMENT
EXECUTE FUNCTION migration.check_migration_journals_limit ();
