import { Request, Response } from 'express'
import { PrismaClient } from '@prisma/client'
import { v4 as uuidv4 } from 'uuid'

const prisma = new PrismaClient()

function generateRoomCode(): string {
  return uuidv4().replace(/-/g, '').substring(0, 6).toUpperCase()
}

export const startSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!
    const { quizId } = req.body

    if (!quizId) {
      res.status(400).json({ error: 'quizId is required' })
      return
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: Number(quizId) },
      include: { questions: true },
    })

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' })
      return
    }

    if (quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    if (!quiz.isPublished) {
      res.status(400).json({ error: 'Quiz must be published before starting' })
      return
    }

    if (quiz.questions.length === 0) {
      res.status(400).json({ error: 'Quiz has no questions' })
      return
    }

    let roomCode = generateRoomCode()
    let attempts = 0
    while (await prisma.quizSession.findUnique({ where: { roomCode } })) {
      roomCode = generateRoomCode()
      if (++attempts > 10) throw new Error('Could not generate unique room code')
    }

    const session = await prisma.quizSession.create({
      data: {
        quizId: Number(quizId),
        organizerId: user.userId,
        roomCode,
        status: 'WAITING',
      },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            description: true,
            difficulty: true,
            timeLimit: true,
          },
        },
      },
    })

    const result = {
      ...session,
      quiz: {
        ...session.quiz,
        _count: {
          questions: quiz.questions.length,
        },
      },
    }

    res.status(201).json(result)
  } catch (error) {
    console.error('Start session error:', error)
    res.status(500).json({ error: 'Failed to start session' })
  }
}

export const getSessionByCode = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code } = req.params

    const session = await prisma.quizSession.findUnique({
      where: { roomCode: code.toUpperCase() },
      include: {
        quiz: { select: { id: true, title: true, description: true, category: true, timeLimit: true } },
        organizer: { select: { username: true, firstName: true } },
        participants: {
          include: { user: { select: { id: true, username: true, firstName: true } } },
          orderBy: { score: 'desc' },
        },
      },
    })

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    res.json(session)
  } catch (error) {
    console.error('Get session error:', error)
    res.status(500).json({ error: 'Failed to fetch session' })
  }
}

export const joinSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!

    const session = await prisma.quizSession.findUnique({
      where: { id: Number(id) },
      include: { quiz: true, participants: true },
    })

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    if (session.status === 'FINISHED') {
      res.status(400).json({ error: 'Session already finished' })
      return
    }

    if (session.quiz.maxParticipants && session.participants.length >= session.quiz.maxParticipants) {
      res.status(400).json({ error: 'Session is full' })
      return
    }

    const participant = await prisma.sessionParticipant.upsert({
      where: { sessionId_userId: { sessionId: Number(id), userId: user.userId } },
      create: { sessionId: Number(id), userId: user.userId },
      update: {},
    })

    res.json({ message: 'Joined successfully', participant, session })
  } catch (error) {
    console.error('Join session error:', error)
    res.status(500).json({ error: 'Failed to join session' })
  }
}

export const submitAnswer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!
    const { questionId, selectedOptionIds } = req.body

    if (!questionId || !Array.isArray(selectedOptionIds)) {
      res.status(400).json({ error: 'questionId and selectedOptionIds[] are required' })
      return
    }

    const session = await prisma.quizSession.findUnique({ where: { id: Number(id) } })

    if (!session || session.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'Session is not active' })
      return
    }

    const existing = await prisma.answer.findFirst({
      where: { sessionId: Number(id), questionId: Number(questionId), userId: user.userId },
    })

    if (existing) {
      res.status(409).json({ error: 'Already answered this question' })
      return
    }

    const correctOptions = await prisma.questionOption.findMany({
      where: { questionId: Number(questionId), isCorrect: true },
    })

    const question = await prisma.question.findUnique({ where: { id: Number(questionId) } })
    if (!question) {
      res.status(404).json({ error: 'Question not found' })
      return
    }

    const correctIds = correctOptions.map((o) => o.id).sort()
    const selectedIds = [...selectedOptionIds].map(Number).sort()
    const isCorrect = JSON.stringify(correctIds) === JSON.stringify(selectedIds)
    const pointsEarned = isCorrect ? question.points : 0

    const answer = await prisma.answer.create({
      data: {
        sessionId: Number(id),
        questionId: Number(questionId),
        userId: user.userId,
        selectedOptions: selectedOptionIds.map(Number),
        isCorrect,
        pointsEarned,
      },
    })

    await prisma.sessionParticipant.updateMany({
      where: { sessionId: Number(id), userId: user.userId },
      data: { score: { increment: pointsEarned } },
    })

    res.json({ isCorrect, pointsEarned, correctOptionIds: correctIds, answer })
  } catch (error) {
    console.error('Submit answer error:', error)
    res.status(500).json({ error: 'Failed to submit answer' })
  }
}

export const getResults = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params

    const session = await prisma.quizSession.findUnique({
      where: { id: Number(id) },
      include: {
        quiz: { select: { title: true } },
        participants: {
          include: { user: { select: { id: true, username: true, firstName: true, avatarUrl: true } } },
          orderBy: { score: 'desc' },
        },
      },
    })

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    res.json({
      session: {
        id: session.id,
        roomCode: session.roomCode,
        status: session.status,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        quizTitle: session.quiz.title,
      },
      leaderboard: session.participants.map((p, i) => ({
        rank: i + 1,
        userId: p.userId,
        username: p.user.firstName || p.user.username,
        avatarUrl: p.user.avatarUrl,
        score: p.score,
      })),
    })
  } catch (error) {
    console.error('Get results error:', error)
    res.status(500).json({ error: 'Failed to fetch results' })
  }
}

export const getUserHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user!

    if (user.role === 'ORGANIZER') {
      const sessions = await prisma.quizSession.findMany({
        where: { organizerId: user.userId },
        include: {
          quiz: { select: { title: true, category: true } },
          participants: { select: { score: true } },
        },
        orderBy: { createdAt: 'desc' },
      })

      res.json(sessions.map((s) => ({
        id: s.id,
        roomCode: s.roomCode,
        status: s.status,
        quizTitle: s.quiz.title,
        category: s.quiz.category,
        participantsCount: s.participants.length,
        createdAt: s.createdAt,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
      })))
    } else {
      const participations = await prisma.sessionParticipant.findMany({
        where: { userId: user.userId },
        include: {
          session: {
            include: { quiz: { select: { title: true, category: true } } },
          },
        },
        orderBy: { joinedAt: 'desc' },
      })

      res.json(participations.map((p) => ({
        id: p.id,
        sessionId: p.sessionId,
        roomCode: p.session.roomCode,
        status: p.session.status,
        quizTitle: p.session.quiz.title,
        category: p.session.quiz.category,
        score: p.score,
        rank: p.rank,
        joinedAt: p.joinedAt,
      })))
    }
  } catch (error) {
    console.error('Get history error:', error)
    res.status(500).json({ error: 'Failed to fetch history' })
  }
}