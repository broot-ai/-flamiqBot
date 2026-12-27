-- Город Серийчика: что человек нашёл в игре, его искры, стикеры и победы
CREATE TABLE IF NOT EXISTS city (uid INTEGER PRIMARY KEY, items TEXT NOT NULL DEFAULT '[]', sparks TEXT NOT NULL DEFAULT '[]', money INTEGER NOT NULL DEFAULT 0, emo TEXT NOT NULL DEFAULT '[]', look TEXT NOT NULL DEFAULT '{}', wins INTEGER NOT NULL DEFAULT 0, games INTEGER NOT NULL DEFAULT 0, fives INTEGER NOT NULL DEFAULT 0, quest TEXT NOT NULL DEFAULT '{}', anon INTEGER NOT NULL DEFAULT 0, pub INTEGER NOT NULL DEFAULT 0, room TEXT, seen INTEGER, mute INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS city_wins ON city(wins);
-- Комнаты: сколько в них людей. Записи старше двух минут считаются пустыми
CREATE TABLE IF NOT EXISTS city_rooms (room TEXT PRIMARY KEY, n INTEGER NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
-- Дневной расход сервера: у игры есть потолок, чтобы она не мешала работе бота
CREATE TABLE IF NOT EXISTS city_day (day INTEGER PRIMARY KEY, secs INTEGER NOT NULL DEFAULT 0, msgs INTEGER NOT NULL DEFAULT 0);
