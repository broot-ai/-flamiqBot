ALTER TABLE users ADD COLUMN tree_pub INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS users_tree_pub ON users(tree_pub) WHERE tree_pub=1;
