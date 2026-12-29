FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl bzip2 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir torch==2.16.0 --index-url https://download.pytorch.org/whl/cpu
# Ударения: silero-stress, лицензия MIT
RUN pip install --no-cache-dir sherpa-onnx==2.0.4 silero-stress==1.5 num2words==0.5.14 numpy
# Голос: Supertonic 3
RUN mkdir -p /voice && curl -fsSL --retry 4 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 | tar xj -C /voice --strip-components=1
WORKDIR /app
COPY studio.py ./
COPY faces ./faces
EXPOSE 8080
CMD ["python", "-u", "studio.py"]
