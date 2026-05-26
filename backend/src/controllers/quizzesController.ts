import { Request, Response } from 'express'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export const getQuizzes = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!
    const { category, difficulty, search } = req.query

    const where: Record<string, unknown> = {}

    if (user.role === 'ORGANIZER') {
      where.creatorId = user.userId
    } else {
      where.isPublished = true
    }

    if (category) where.category = String(category)
    if (difficulty) where.difficulty = String(difficulty)
    if (search) {
      where.title = { contains: String(search), mode: 'insensitive' }
    }

    const quizzes = await prisma.quiz.findMany({
      where,
      include: {
        creator: { select: { username: true, firstName: true } },
        _count: { select: { questions: true, sessions: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(quizzes)
  } catch (error) {
    console.error('Get quizzes error:', error)
    res.status(500).json({ error: 'Failed to fetch quizzes' })
  }
}

export const getQuizById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!

    const quiz = await prisma.quiz.findUnique({
      where: { id: Number(id) },
      include: {
        creator: { select: { id: true, username: true, firstName: true } },
        questions: {
          include: { options: { orderBy: { order: 'asc' } } },
          orderBy: { order: 'asc' },
        },
        _count: { select: { questions: true, sessions: true } },
      },
    })

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' })
      return
    }

    if (!quiz.isPublished && quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Quiz is not published' })
      return
    }

    if (user.role === 'PARTICIPANT') {
      const sanitized = {
        ...quiz,
        questions: quiz.questions.map((q) => ({
          ...q,
          options: q.options.map(({ isCorrect: _, ...opt }) => opt),
        })),
      }
      res.json(sanitized)
      return
    }

    res.json(quiz)
  } catch (error) {
    console.error('Get quiz by id error:', error)
    res.status(500).json({ error: 'Failed to fetch quiz' })
  }
}

export const createQuiz = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!
    const { title, description, category, difficulty, timeLimit, maxParticipants } = req.body

    if (!title) {
      res.status(400).json({ error: 'Title is required' })
      return
    }

    const quiz = await prisma.quiz.create({
      data: {
        creatorId: user.userId,
        title,
        description: description || null,
        category: category || null,
        difficulty: difficulty || 'MEDIUM',
        timeLimit: timeLimit ? Number(timeLimit) : null,
        maxParticipants: maxParticipants ? Number(maxParticipants) : null,
        isPublished: false,
      },
    })

    res.status(201).json(quiz)
  } catch (error) {
    console.error('Create quiz error:', error)
    res.status(500).json({ error: 'Failed to create quiz' })
  }
}

export const updateQuiz = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!
    const { title, description, category, difficulty, timeLimit, maxParticipants, isPublished } = req.body

    const quiz = await prisma.quiz.findUnique({ where: { id: Number(id) } })

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' })
      return
    }

    if (quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    const updated = await prisma.quiz.update({
      where: { id: Number(id) },
      data: {
        title: title ?? quiz.title,
        description: description !== undefined ? description : quiz.description,
        category: category !== undefined ? category : quiz.category,
        difficulty: difficulty ?? quiz.difficulty,
        timeLimit: timeLimit !== undefined ? Number(timeLimit) : quiz.timeLimit,
        maxParticipants: maxParticipants !== undefined ? Number(maxParticipants) : quiz.maxParticipants,
        isPublished: isPublished !== undefined ? isPublished : quiz.isPublished,
      },
      include: {
        questions: { include: { options: { orderBy: { order: 'asc' } } }, orderBy: { order: 'asc' } },
      },
    })

    res.json(updated)
  } catch (error) {
    console.error('Update quiz error:', error)
    res.status(500).json({ error: 'Failed to update quiz' })
  }
}

export const deleteQuiz = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!

    const quiz = await prisma.quiz.findUnique({ where: { id: Number(id) } })

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' })
      return
    }

    if (quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    await prisma.quiz.delete({ where: { id: Number(id) } })

    res.json({ message: 'Quiz deleted successfully' })
  } catch (error) {
    console.error('Delete quiz error:', error)
    res.status(500).json({ error: 'Failed to delete quiz' })
  }
}

export const addQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { quizId } = req.params
    const user = req.user!
    const { type, questionText, imageUrl, points, options, correctAnswer } = req.body

    const quiz = await prisma.quiz.findUnique({ where: { id: Number(quizId) } })

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' })
      return
    }

    if (quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    if (!questionText) {
      res.status(400).json({ error: 'Question text is required' })
      return
    }

    const count = await prisma.question.count({ where: { quizId: Number(quizId) } })

    if (type === 'TEXT' && !correctAnswer) {
      res.status(400).json({ error: 'Correct answer is required for TEXT questions' })
      return
    }

    if (type === 'MULTIPLE_CHOICE' && (!options || !options.some((o: any) => o.isCorrect))) {
      res.status(400).json({ error: 'At least one correct option is required for MULTIPLE_CHOICE questions' })
      return
    }

    const question = await prisma.question.create({
      data: {
        quizId: Number(quizId),
        order: count,
        type: type || 'TEXT',
        questionText,
        imageUrl: imageUrl || null,
        correctAnswer: correctAnswer || null,
        points: points ? Number(points) : 10,
        options: {
          create: (options || []).map((o: { optionText: string; optionImage?: string; isCorrect: boolean; order: number }) => ({
            optionText: o.optionText || null,
            optionImage: o.optionImage || null,
            isCorrect: o.isCorrect || false,
            order: o.order,
          })),
        },
      },
      include: { options: { orderBy: { order: 'asc' } } },
    })

    res.status(201).json(question)
  } catch (error) {
    console.error('Add question error:', error)
    res.status(500).json({ error: 'Failed to add question' })
  }
}