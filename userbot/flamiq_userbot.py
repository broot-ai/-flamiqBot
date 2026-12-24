#!/usr/bin/env python3
"""Flamiq userbot: подписывает контакты огоньком («Аня 🔥12») и засчитывает ваши сообщения.

Работает на вашем компьютере. Код входа, пароль и файл сессии никуда не отправляются:
сервер Flamiq получает только ключ и пару «кому, когда» для людей с общим огоньком.
"""
import asyncio, getpass, json, os, re, sys, time, urllib.request, urllib.error
from pathlib import Path
from telethon import TelegramClient, events, errors
from telethon.tl.functions.contacts import AddContactRequest
from telethon.tl.types import User

HERE = Path(__file__).resolve().parent
CONF, SESSION = HERE / "config.json", HERE / "flamiq"
SERVER = os.environ.get("FLAMIQ_URL", "https://flamiq.brootai.workers.dev")
TAG = re.compile(r"\s*🔥\s?\d+\s*$")
EVERY = 15 * 60   # проверка серий
PAUSE = 20        # между переименованиями, чтобы не упереться в лимиты Telegram


def strip(s): return TAG.sub("", s or "").strip()


def new_name(first, last, streak):
    """Возвращает (имя, фамилия) с огоньком в конце; при streak=0 огонёк снимается."""
    first, last, tag = strip(first), strip(last), f"🔥{streak}" if streak > 0 else ""
    return first or "Друг", (f"{last[:56]} {tag}".strip() if tag else last)


def api(key, path, body=None):
    req = urllib.request.Request(SERVER + path, data=json.dumps(body).encode() if body else None,
                                 headers={"authorization": "Bearer " + key, "content-type": "application/json", "user-agent": "flamiq-userbot/1"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def config():
    if CONF.exists():
        return json.loads(CONF.read_text())
    print("Первый запуск.\n1) На my.telegram.org → API development tools возьмите api_id и api_hash.\n2) Ключ Flamiq: бот → Профиль → «Огонёк у имён друзей».\n")
    c = {"api_id": int(input("api_id: ").strip()), "api_hash": getpass.getpass("api_hash (не отображается): ").strip(),
         "key": getpass.getpass("Ключ Flamiq (не отображается): ").strip()}
    CONF.touch(mode=0o600); CONF.write_text(json.dumps(c)); os.chmod(CONF, 0o600)
    return c


async def rename(client, user, streak):
    first, last = new_name(user.first_name, user.last_name, streak)
    if (first, last) == (user.first_name or "", user.last_name or ""):
        return False
    await client(AddContactRequest(id=await client.get_input_entity(user), first_name=first, last_name=last,
                                   phone=user.phone or "", add_phone_privacy_exception=False))
    print(time.strftime("%H:%M"), "имя обновлено:", first, last)
    return True


async def sync(client, key, clear=False):
    data = await asyncio.to_thread(api, key, "/ub/flames")
    if data["uid"] != (await client.get_me()).id:
        sys.exit("Ключ создан в другом аккаунте Telegram. Создайте ключ в том аккаунте, в который вошли.")
    want = {f["peer"]: 0 if clear else f["streak"] for f in data["flames"]}
    people = {}
    async for d in client.iter_dialogs():
        if isinstance(d.entity, User) and d.entity.contact:
            people[d.entity.id] = d.entity
    for uid, u in people.items():
        tagged = TAG.search(u.last_name or "") or TAG.search(u.first_name or "")
        if uid not in want and not tagged:
            continue
        if await rename(client, u, want.get(uid, 0)):
            await asyncio.sleep(PAUSE)
    for uid in want.keys() - people.keys():
        print(f"Человек с id {uid} не в контактах: добавьте его, чтобы видеть огонёк у имени.")
    return set(want)


async def main():
    c = config()
    client = TelegramClient(str(SESSION), c["api_id"], c["api_hash"], flood_sleep_threshold=60)
    await client.start(phone=lambda: input("Телефон с +: "), code_callback=lambda: input("Код из Telegram: "),
                       password=lambda: getpass.getpass("Облачный пароль: "))
    if Path(str(SESSION) + ".session").exists():
        os.chmod(str(SESSION) + ".session", 0o600)
    if "--clear" in sys.argv:
        await sync(client, c["key"], clear=True); print("Огоньки у имён убраны."); return
    if "--logout" in sys.argv:
        await client.log_out(); print("Вы вышли, сессия удалена."); return

    peers, last = set(), {}

    @client.on(events.NewMessage(outgoing=True, func=lambda e: e.is_private))
    async def sent(e):
        if e.chat_id not in peers or time.time() - last.get(e.chat_id, 0) < 600:
            return
        try:
            await asyncio.to_thread(api, c["key"], "/ub/sent", {"peer": e.chat_id, "date": int(e.date.timestamp())})
            last[e.chat_id] = time.time()
        except Exception as x:
            print("Не удалось отправить отметку:", x)

    print("Flamiq работает. Остановить: Ctrl+C. Убрать огоньки: --clear. Выйти из аккаунта: --logout.")
    while True:
        wait = EVERY
        try:
            peers.clear(); peers.update(await sync(client, c["key"]))
        except errors.FloodWaitError as x:
            wait = x.seconds + 60; print(f"Telegram просит подождать {x.seconds} с.")
        except urllib.error.HTTPError as x:
            if x.code == 401:
                CONF.unlink(); sys.exit("Ключ Flamiq не подходит. Создайте новый и запустите программу снова.")
            print("Сервер ответил ошибкой:", x.code)
        except Exception as x:
            print("Проверка не удалась, повторю позже:", x)
        await asyncio.sleep(wait)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nОстановлено.")
