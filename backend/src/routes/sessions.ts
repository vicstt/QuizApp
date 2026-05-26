import { Router } from 'express';
import {
  startSession,
  getSessionByCode,
  joinSession,
  submitAnswer,
  getResults,
  getUserHistory,
} from '../controllers/sessionsController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Все маршруты требуют аутентификации
router.use(authenticate);

// Создание сессии (организатор)
router.post('/start', startSession);

// Получить сессию по коду комнаты
router.get('/:code', getSessionByCode);

// Присоединиться к сессии (участник)
router.post('/:id/join', joinSession);

// Отправить ответ (REST fallback)
router.post('/:id/submit', submitAnswer);

// Получить результаты сессии
router.get('/:id/results', getResults);

// Получить историю сессий пользователя
router.get('/history/user', getUserHistory);

export default router;