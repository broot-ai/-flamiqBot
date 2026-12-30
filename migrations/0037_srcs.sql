-- Кто пришёл из соцсети: один человек на одну ссылку считается один раз. fresh — раньше его в боте не было
CREATE TABLE IF NOT EXISTS srcs (k TEXT NOT NULL, uid INTEGER NOT NULL, fresh INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, PRIMARY KEY (k, uid)) WITHOUT ROWID;
