import { Router } from 'express'
import {
  getQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  addQuestion,
} from '../controllers/quizzesController'
import { authenticate, authorize } from '../middleware/auth'

const router = Router()

// GET /api/quizzes — список квизов
router.get('/', authenticate, getQuizzes)

// POST /api/quizzes — создать квиз (только организатор)
router.post('/', authenticate, authorize('ORGANIZER'), createQuiz)

// GET /api/quizzes/:id — квиз по ID
router.get('/:id', authenticate, getQuizById)

// PUT /api/quizzes/:id — обновить квиз
router.put('/:id', authenticate, authorize('ORGANIZER'), updateQuiz)

// DELETE /api/quizzes/:id — удалить квиз
router.delete('/:id', authenticate, authorize('ORGANIZER'), deleteQuiz)

// POST /api/quizzes/:quizId/questions — добавить вопрос к квизу
router.post('/:quizId/questions', authenticate, authorize('ORGANIZER'), addQuestion)

export default router