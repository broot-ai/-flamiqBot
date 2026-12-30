-- Ролики про Серийчика из TikTok. id — номер ролика в TikTok, поэтому один ролик прислать дважды нельзя.
-- st: new — ждёт проверки, ok — засчитан, paid — выплачен, no — не засчитан. Удалили данные — остаётся только номер ролика
CREATE TABLE IF NOT EXISTS clips (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, url TEXT NOT NULL, st TEXT NOT NULL DEFAULT 'new', views INTEGER NOT NULL DEFAULT 0, sum INTEGER NOT NULL DEFAULT 0, why TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS clips_uid ON clips(uid, ts);
