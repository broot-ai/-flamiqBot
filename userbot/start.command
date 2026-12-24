#!/bin/bash
# Mac: двойной щелчок. При первом запуске сам поставит всё нужное.
cd "$(dirname "$0")" || exit 1
command -v python3 >/dev/null || { echo "Нужен Python 3: python.org/downloads"; read -r; exit 1; }
[ -d venv ] || python3 -m venv venv
./venv/bin/python -c "import telethon" 2>/dev/null || ./venv/bin/pip install -q "telethon>=1.36,<2" || exit 1
exec ./venv/bin/python flamiq_userbot.py "$@"
