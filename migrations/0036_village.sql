-- Деревня Серийчика: отдельная карта со своими монетами и домами. С городом не связана
CREATE TABLE IF NOT EXISTS village (uid INTEGER PRIMARY KEY, money INTEGER NOT NULL DEFAULT 300, v INTEGER, house INTEGER, paid INTEGER NOT NULL DEFAULT 0, style TEXT NOT NULL DEFAULT '{}', open INTEGER NOT NULL DEFAULT 1, day INTEGER NOT NULL DEFAULT 0, coins TEXT NOT NULL DEFAULT '[]', jobs INTEGER NOT NULL DEFAULT 0, job TEXT, last INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, bought INTEGER) WITHOUT ROWID;
-- Один дом одному человеку: второй покупатель получит отказ от самой базы
CREATE UNIQUE INDEX IF NOT EXISTS village_house ON village(v, house) WHERE house IS NOT NULL;
CREATE TABLE IF NOT EXISTS village_pass (uid INTEGER PRIMARY KEY, ts INTEGER NOT NULL) WITHOUT ROWID;
