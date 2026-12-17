CREATE TABLE IF NOT EXISTS recent_names (
  name_key text PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 24),
  seq bigint GENERATED ALWAYS AS IDENTITY
);
