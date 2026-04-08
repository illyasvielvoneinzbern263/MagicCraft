Magicraft backend deploy

Что внутри:
- server.js
- package.json
- .env.example
- render.yaml
- railway.json

Что нужно перед запуском:
1. Создать новый Node.js web service на Render или Railway
2. Загрузить папку backend
3. Указать переменные окружения:
   JWT_SECRET = длинный секрет
   CORS_ORIGIN = адрес твоего сайта Cloudflare Pages

Пример CORS_ORIGIN:
https://your-cloudflare-pages-domain.pages.dev

После публикации backend:
1. Открой файл config.js в корне сайта
2. Замени адрес API на:
   https://твой-backend.onrender.com/api
   или
   https://твой-backend.up.railway.app/api
3. Перезалей сайт на Cloudflare Pages

Маршруты API:
- GET  /api/health
- POST /api/register
- POST /api/login
- GET  /api/profile
