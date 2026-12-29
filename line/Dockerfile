FROM python:3.13-slim
# Звонки Telegram: ntgcalls, лицензия LGPL-3.0
RUN pip install --no-cache-dir ntgcalls==3.0.7 aiohttp==3.14.5 webrtcvad-wheels==2.0.14.post1
WORKDIR /app
COPY line.py ./
EXPOSE 8080
CMD ["python", "-u", "line.py"]
