import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

import authRoutes from './routes/auth';
import quizzesRoutes from './routes/quizzes';
import questionsRoutes from './routes/questions';
import sessionsRoutes from './routes/sessions';

app.use('/api/auth', authRoutes);
app.use('/api/quizzes', quizzesRoutes);
app.use('/api/questions', questionsRoutes);
app.use('/api/sessions', sessionsRoutes);

io.on('connection', (socket) => {
  console.log('User connected:', socket.id)

  socket.on('join_quiz', async (data) => {
    const { roomCode } = data
    socket.join(roomCode)
    console.log(`Socket ${socket.id} joined room ${roomCode}`)
    
    const sockets = await io.in(roomCode).fetchSockets()
    io.to(roomCode).emit('participant_joined', {
      participants: sockets.map(s => ({ id: s.id }))
    })
  })

  socket.on('start_quiz', async (data) => {
    const { roomCode } = data
    console.log('Starting quiz in room:', roomCode)
    
    try {
      const { PrismaClient } = await import('@prisma/client')
      const prisma = new PrismaClient()
      
      const session = await prisma.quizSession.findUnique({
        where: { roomCode },
        include: {
          quiz: {
            include: {
              questions: {
                include: { options: { orderBy: { order: 'asc' } } },
                orderBy: { order: 'asc' }
              }
            }
          }
        }
      })

      if (!session) return

      await prisma.quizSession.update({
        where: { roomCode },
        data: { status: 'IN_PROGRESS', startedAt: new Date() }
      })

      io.to(roomCode).emit('quiz_started', { roomCode })

      const questions = session.quiz.questions
      if (questions.length > 0) {
        const first = questions[0]
        await prisma.quizSession.update({
          where: { roomCode },
          data: { currentQuestionId: first.id }
        })
        io.to(roomCode).emit('question_show', {
          ...first,
          totalQuestions: questions.length
        })
      }
    } catch (err) {
      console.error('start_quiz error:', err)
    }
  })

  socket.on('next_question', async (data) => {
    const { roomCode } = data
    try {
      const { PrismaClient } = await import('@prisma/client')
      const prisma = new PrismaClient()

      const session = await prisma.quizSession.findUnique({
        where: { roomCode },
        include: {
          quiz: {
            include: {
              questions: {
                include: { options: { orderBy: { order: 'asc' } } },
                orderBy: { order: 'asc' }
              }
            }
          }
        }
      })

      if (!session) return

      const questions = session.quiz.questions
      const currentIdx = questions.findIndex(q => q.id === session.currentQuestionId)
      const nextQuestion = questions[currentIdx + 1]

      if (nextQuestion) {
        await prisma.quizSession.update({
          where: { roomCode },
          data: { currentQuestionId: nextQuestion.id }
        })
        io.to(roomCode).emit('question_show', {
          ...nextQuestion,
          totalQuestions: questions.length
        })
      } else {
        await prisma.quizSession.update({
          where: { roomCode },
          data: { status: 'FINISHED', endedAt: new Date() }
        })

        const participants = await prisma.sessionParticipant.findMany({
          where: { sessionId: session.id },
          include: { user: { select: { username: true } } },
          orderBy: { score: 'desc' }
        })

        const leaderboard = participants.map((p, i) => ({
          rank: i + 1,
          username: p.user.username,
          score: p.score
        }))

        io.to(roomCode).emit('quiz_ended', { leaderboard })
      }
    } catch (err) {
      console.error('next_question error:', err)
    }
  })

  socket.on('submit_answer', async (data) => {
    const { roomCode, questionId, selectedOptions, textAnswer, userId } = data
    try {
      const { PrismaClient } = await import('@prisma/client')
      const prisma = new PrismaClient()

      const session = await prisma.quizSession.findUnique({ where: { roomCode } })
      if (!session) return

      const question = await prisma.question.findUnique({
        where: { id: questionId },
        include: { options: true }
      })
      if (!question) return

      let isCorrect = false
      let pointsEarned = 0

      if (question.type === 'TEXT' || question.type === 'IMAGE') {
        // Для TEXT и IMAGE сравниваем текстовый ответ
        isCorrect = question.correctAnswer?.toLowerCase().trim() === 
                    textAnswer?.toLowerCase().trim()
      } else if (question.type === 'MULTIPLE_CHOICE' || question.type === 'IMAGE_CHOICE') {
        // Для MULTIPLE_CHOICE и IMAGE_CHOICE сравниваем выбранные варианты
        const correctIds = question.options.filter(o => o.isCorrect).map(o => o.id)
        isCorrect = correctIds.length === selectedOptions?.length &&
                    correctIds.every((id: number) => selectedOptions.includes(id))
      }

      if (isCorrect) pointsEarned = question.points

      await prisma.answer.create({
        data: {
          sessionId: session.id,
          questionId,
          userId,
          selectedOptions: selectedOptions || [],
          isCorrect,
          pointsEarned
        }
      })

      if (isCorrect) {
        await prisma.sessionParticipant.updateMany({
          where: { sessionId: session.id, userId },
          data: { score: { increment: pointsEarned } }
        })
      }

      socket.emit('answer_received', { isCorrect, pointsEarned })

      const participants = await prisma.sessionParticipant.findMany({
        where: { sessionId: session.id },
        include: { user: { select: { username: true } } },
        orderBy: { score: 'desc' }
      })

      io.to(roomCode).emit('leaderboard_update', {
        leaderboard: participants.map((p, i) => ({
          rank: i + 1,
          username: p.user.username,
          score: p.score
        }))
      })
    } catch (err) {
      console.error('submit_answer error:', err)
    }
  })

  socket.on('finish_quiz', async (data) => {
    const { roomCode } = data
    try {
      const { PrismaClient } = await import('@prisma/client')
      const prisma = new PrismaClient()

      const session = await prisma.quizSession.findUnique({
        where: { roomCode }
      })
      if (!session) return

      await prisma.quizSession.update({
        where: { roomCode },
        data: { status: 'FINISHED', endedAt: new Date() }
      })

      const participants = await prisma.sessionParticipant.findMany({
        where: { sessionId: session.id },
        include: { user: { select: { username: true } } },
        orderBy: { score: 'desc' }
      })

      const leaderboard = participants.map((p, i) => ({
        rank: i + 1,
        username: p.user.username,
        score: p.score
      }))

      io.to(roomCode).emit('quiz_ended', { leaderboard })
    } catch (err) {
      console.error('finish_quiz error:', err)
    }
  })

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id)
  })
})

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
});

export { app, io };