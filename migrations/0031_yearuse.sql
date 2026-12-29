-- «Итоги года»: кто открыл раздел, посчитал итоги и поделился. Только отметки времени, без самих итогов
CREATE TABLE IF NOT EXISTS yearuse (uid INTEGER NOT NULL, y INTEGER NOT NULL, opened INTEGER, done INTEGER, story INTEGER, stories INTEGER NOT NULL DEFAULT 0, sent INTEGER, saved INTEGER, last INTEGER NOT NULL, PRIMARY KEY (uid, y));
CREATE INDEX IF NOT EXISTS yearuse_last ON yearuse(y, last);
