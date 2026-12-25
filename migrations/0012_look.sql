-- Вид общего огонька: персонаж, цвет и имя. Один на двоих, менять может любой
ALTER TABLE flames ADD COLUMN skin TEXT NOT NULL DEFAULT 'std';
ALTER TABLE flames ADD COLUMN hue TEXT NOT NULL DEFAULT 'fire';
ALTER TABLE flames ADD COLUMN title TEXT;
