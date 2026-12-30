-- Сообщение, которое ждёт ответа «от меня», «анонимно» или «отмена». Одно на человека, зашифровано, живёт 30 минут
CREATE TABLE IF NOT EXISTS passask (uid INTEGER PRIMARY KEY, data TEXT NOT NULL, ts INTEGER NOT NULL);
