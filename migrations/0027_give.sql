-- Игрушки в подарок: одна запись — одна ссылка — один подарок. fo — кому (пусто: первому, кто откроет), uid — кто забрал
CREATE TABLE IF NOT EXISTS toygifts (code TEXT PRIMARY KEY, k TEXT NOT NULL, wish TEXT NOT NULL DEFAULT '', fo INTEGER, by INTEGER NOT NULL, uid INTEGER, off INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, took INTEGER) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS toygifts_fo ON toygifts(fo, uid);
