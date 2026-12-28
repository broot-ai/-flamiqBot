-- Серийчик AI: сколько вопросов человек задал за день (без текста) и на какое сообщение администратора кому отвечать
CREATE TABLE IF NOT EXISTS aiday (uid INTEGER NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (uid, day)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS asks (admin INTEGER NOT NULL, mid INTEGER NOT NULL, uid INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (admin, mid)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS asks_uid ON asks(uid, ts);
