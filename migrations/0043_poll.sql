-- Опросы из рассылки: один голос с человека, его можно поменять. Имена в итоги не попадают
CREATE TABLE IF NOT EXISTS pollv (poll TEXT NOT NULL, uid INTEGER NOT NULL, a TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (poll, uid)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS pollv_uid ON pollv(uid);
