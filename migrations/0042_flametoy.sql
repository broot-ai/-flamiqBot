-- Общие игрушки: стоят в одном огоньке, видят их только двое. own=1 — личная игрушка с полки, хозяин может её забрать
CREATE TABLE IF NOT EXISTS flametoys (flame TEXT NOT NULL, k TEXT NOT NULL, uid INTEGER NOT NULL, own INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, PRIMARY KEY (flame, k)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS flametoys_uid ON flametoys(uid);
-- Какая игрушка стоит сейчас и показывать ли пунктирный силуэт, когда место пустое
ALTER TABLE flames ADD COLUMN toy TEXT;
ALTER TABLE flames ADD COLUMN notoy INTEGER NOT NULL DEFAULT 0;
ALTER TABLE toybuys ADD COLUMN flame TEXT;
