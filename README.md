# TSSub — Telegram Mini App (MVP)

MVP для трекинга подписок в Telegram Mini App: **web (Next.js)** + **api (Fastify/Prisma)** + **Postgres** + **Nginx** + **Let's Encrypt**.

## Быстрый старт локально (Docker)
1) Скопируйте `.env.example` в `.env` и заполните `BOT_TOKEN`.
2) Запустите:
```bash
docker compose up -d --build
```
3) Создайте миграцию (один раз):
```bash
docker exec -it tssub_api sh -lc "cd /app && npx prisma migrate dev --name init"
```
4) Проверка:
```bash
curl -i http://127.0.0.1:3001/health
```

## Продакшн
Рекомендуем: `tssub.ru` → web, `api.tssub.ru` → api.

Смотрите `infra/nginx/conf.d/http.conf` и шаги в `DEPLOYMENT.md`.
# tssub
