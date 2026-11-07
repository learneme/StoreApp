# Written by blitz.cloud for this project. It is yours now: blitz.cloud
# builds from it as it is, and you can change it like any other file.
########## Front-end build stage (only the apps whose build actually works) ##########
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

RUN cd /repo/FrontEnd/articles && npm run build && cd /repo \
 && cd /repo/FrontEnd/courses && npm run build && cd /repo

########## Python runtime stage ##########
FROM python:3.12-slim AS final

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080

WORKDIR /app

COPY installed-packages.txt ./installed-packages.txt
RUN pip install --no-cache-dir --upgrade pip \
 && pip install --no-cache-dir -r installed-packages.txt \
 && pip install --no-cache-dir gunicorn

COPY manage.py ./manage.py
COPY StoreApp ./StoreApp
COPY articles ./articles
COPY courses ./courses
COPY formations ./formations
COPY index ./index
COPY management ./management
COPY stock ./stock
COPY store ./store

# built static assets for articles and courses (overwrite any stale committed ones)
COPY --from=fe-build /repo/articles/static ./articles/static
COPY --from=fe-build /repo/courses/static ./courses/static

RUN mkdir -p /app/staticfiles && chown -R 1000:1000 /app

EXPOSE 8080
USER 1000:1000

RUN python manage.py collectstatic --noinput || true

CMD ["gunicorn", "StoreApp.wsgi:application", "--bind", "0.0.0.0:8080", "--workers", "3"]
