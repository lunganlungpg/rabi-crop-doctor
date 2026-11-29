# Container packaging Rabi Crop Doctor (Gemini Vision CLI + KVK advisories + field incidence + Node exports)
FROM python:3.12-slim

LABEL org.opencontainers.image.title="Rabi Crop Doctor" \
      org.opencontainers.image.description="Google Gemini Vision AI crop disease diagnosis and field incidence tool for Indian Rabi farmers" \
      org.opencontainers.image.source="https://github.com/lunganlungpg/rabi-crop-doctor" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY pyproject.toml README.md LICENSE ./
COPY python ./python
COPY data ./data
COPY kaggle_samples ./kaggle_samples
COPY tests ./tests
COPY web ./web

RUN pip install --no-cache-dir --no-deps .

ENTRYPOINT ["rabi-doctor"]
CMD ["--advisory", "wheat_yellow_rust"]
