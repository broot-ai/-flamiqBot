FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl bzip2 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir piper-tts==1.9.3 numpy
# Голос dmitri: NabuCasa voice-datasets, лицензия CC0
RUN mkdir -p /voice && curl -fsSL --retry 4 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ru_RU-dmitri-medium.tar.bz2 | tar xj -C /voice --strip-components=1 && rm -rf /voice/espeak-ng-data
WORKDIR /app
COPY studio.py ./
COPY faces ./faces
EXPOSE 8080
CMD ["python", "-u", "studio.py"]
