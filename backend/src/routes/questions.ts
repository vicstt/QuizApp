import { Router } from 'express'
import { updateQuestion, deleteQuestion } from '../controllers/questionsController'
import { authenticate, authorize } from '../middleware/auth'

const router = Router()

// PUT /api/questions/:id
router.put('/:id', authenticate, authorize('ORGANIZER'), updateQuestion)

// DELETE /api/questions/:id
router.delete('/:id', authenticate, authorize('ORGANIZER'), deleteQuestion)

export default router