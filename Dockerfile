# ===== المرحلة 1: بناء الواجهة (React) =====
FROM node:20-alpine AS frontend
WORKDIR /app/ebaz-frontend
COPY ebaz-frontend/package*.json ./
RUN npm install --legacy-peer-deps
COPY ebaz-frontend/ ./
RUN npm run build

# ===== المرحلة 2: بناء الخلفية (Django) =====
FROM python:3.11-slim
WORKDIR /app

# تثبيت المكتبات الأساسية لتشغيل قاعدة البيانات
RUN apt-get update && apt-get install -y \
    libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# تثبيت مكتبات بايثون
COPY requirements.txt .
RUN pip install --upgrade pip && pip install --no-cache-dir -r requirements.txt

# نسخ ملفات المشروع بالكامل
COPY . .

# نسخ ملفات الواجهة المبنية من المرحلة السابقة إلى مسار الواجهة
COPY --from=frontend /app/ebaz-frontend/dist /app/ebaz-frontend/dist

# تجميع الملفات الثابتة (Static Files)
RUN python manage.py collectstatic --noinput

# فتح المنفذ
EXPOSE 8000

# أمر التشغيل النهائي مع انتظار قاعدة البيانات (تجنب race condition)
CMD ["sh", "-c", "\
  echo 'Waiting for database...' && \
  for i in $(seq 1 30); do \
    python manage.py migrate --noinput && break || \
    (echo \"DB not ready, retry $i/30...\"; sleep 3); \
  done && \
  echo 'Linking delivery provider logos...' && \
  python link_logos_to_providers.py && \
  gunicorn ebaz.wsgi:application --bind 0.0.0.0:$PORT --workers 2 \
"]