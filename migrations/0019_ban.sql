-- Кому владелец закрыл доступ. Отдельно от users: удаление аккаунта блокировку не снимает
CREATE TABLE bans (uid INTEGER PRIMARY KEY, ts INTEGER NOT NULL);
