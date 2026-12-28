-- Фото, снятые телефоном Серийчика в городе. Сами картинки лежат в хранилище PHOTOS под именем id
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, ts INTEGER NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, size INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS photos_uid ON photos(uid, ts);
