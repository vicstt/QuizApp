# QuizApp - Интерактивное приложение для проведения квизов

## О проекте

QuizApp — веб-приложение для создания и проведения квизов в реальном времени. Организаторы создают квизы, участники подключаются по коду комнаты и отвечают на вопросы. Подсчет баллов и лидерборд обновляются в реальном времени.

**Возможности:** регистрация и авторизация, 4 типа вопросов, запуск по коду комнаты, WebSocket, лидерборд, история.

**Технологии:** Next.js 14, React, TypeScript, Tailwind CSS, Zustand, Node.js, Express, Socket.IO, PostgreSQL, Prisma.

## Установка и запуск

#### 1. Клонирование
```bash
git clone https://github.com/vicstt/QuizApp.git
cd QuizApp
```

#### 2. Установка зависимостей
```bash
cd backend && npm install
cd ../frontend && npm install
cd ..
```

#### 3. Создание базы данных
```bash
sudo -u postgres psql -c "CREATE DATABASE quiz_db;"
```

#### 4. Настройка бэкенда
```bash
cd backend
cat > .env << 'EOF'
DATABASE_URL="postgresql://postgres@localhost:5432/quiz_db"
JWT_SECRET="your_secret_key"
JWT_EXPIRES_IN="7d"
PORT=5000
CORS_ORIGIN="http://localhost:3000"
EOF
npx prisma generate
npx prisma migrate dev --name init
```

#### 5. Запуск бэкенда (терминал 1)
```bash
npm run dev
```

#### 6. Запуск фронтенда (терминал 2)
```bash
cd ../frontend
echo "NEXT_PUBLIC_API_URL=http://localhost:5000/api" > .env.local
npm run dev
```

#### 7. Открыть в браузере
http://localhost:3000

**Демо-аккаунты:**
Организатор: organizer@demo.com / demo123
Участник: participant@demo.com / demo123