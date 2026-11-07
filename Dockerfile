FROM node:22-alpine AS fe-build

WORKDIR /repo

COPY FrontEnd/articles/package.json FrontEnd/articles/package-lock.json /repo/FrontEnd/articles/
COPY FrontEnd/courses/package.json FrontEnd/courses/package-lock.json /repo/FrontEnd/courses/

RUN cd /repo/FrontEnd/articles && npm ci \
    && cd /repo/FrontEnd/courses && npm ci

COPY FrontEnd/articles ./FrontEnd/articles
COPY FrontEnd/courses ./FrontEnd/courses
COPY articles ./articles
COPY courses ./courses

RUN cd /repo/FrontEnd/articles && npm run build \
    && cd /repo/FrontEnd/courses && npm run build


########## Python runtime stage ##########
FROM python:3.12-slim AS final

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080

WORKDIR /app

# Install Python dependencies
COPY requirements.txt .

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir gunicorn

# Copy Django project
COPY manage.py .
COPY StoreApp ./StoreApp
COPY articles ./articles
COPY courses ./courses
COPY formations ./formations
COPY index ./index
COPY management ./management
COPY stock ./stock
COPY store ./store

# Copy built frontend assets
COPY --from=fe-build /repo/articles/static ./articles/static
COPY --from=fe-build /repo/courses/static ./courses/static

# Copy startup script
COPY docker/entrypoint.sh ./docker/entrypoint.sh

# Prepare directories and permissions
RUN chmod +x docker/entrypoint.sh \
    && mkdir -p /app/staticfiles /app/data /app/media \
    && chown -R 1000:1000 /app

# Collect static files
RUN python manage.py collectstatic --noinput \
    && chown -R 1000:1000 /app

EXPOSE 8080

USER 1000:1000

ENTRYPOINT ["./docker/entrypoint.sh"]