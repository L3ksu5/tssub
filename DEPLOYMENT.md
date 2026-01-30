# Deploy на Ubuntu 22.04 (tssub.ru + api.tssub.ru)

## 1) Подготовка
Установите Docker + Compose plugin, откройте порты 80/443/22.

## 2) Настройки окружения
Скопируйте `.env.example` в `.env` и заполните:
- `BOT_TOKEN` — токен бота от BotFather
- `POSTGRES_PASSWORD` — пароль к базе
- `CORS_ORIGIN` — origin фронта (например https://tssub.ru)

## 3) Поднять сервисы
```bash
docker compose up -d --build
```

## 4) Создать миграции Prisma (один раз)
```bash
docker exec -it tssub_api sh -lc "cd /app && npx prisma migrate dev --name init"
```

## 5) SSL (Let's Encrypt)
1) Включите временный HTTP-конфиг (он уже стоит по умолчанию) — нужен для выдачи сертификатов.
2) Выпустите сертификат:
```bash
docker exec -it tssub_certbot certbot certonly \
  --webroot -w /var/www/certbot \
  -d tssub.ru -d api.tssub.ru \
  --email you@example.com --agree-tos --no-eff-email
```
3) Переключите `infra/nginx/conf.d/http.conf` на HTTPS версию и перезапустите nginx:
```bash
docker compose restart nginx
```

## 6) Telegram BotFather
- /setdomain → tssub.ru
- /setmenubutton → Web App → https://tssub.ru
