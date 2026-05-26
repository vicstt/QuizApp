import { Request, Response } from 'express'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export const updateQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!
    const { type, questionText, imageUrl, points, options, correctAnswer } = req.body

    const question = await prisma.question.findUnique({
      where: { id: Number(id) },
      include: { quiz: true },
    })

    if (!question) {
      res.status(404).json({ error: 'Question not found' })
      return
    }

    if (question.quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    await prisma.question.update({
      where: { id: Number(id) },
      data: {
        type: type ?? question.type,
        questionText: questionText ?? question.questionText,
        imageUrl: imageUrl !== undefined ? imageUrl : question.imageUrl,
        correctAnswer: correctAnswer !== undefined ? correctAnswer : question.correctAnswer,
        points: points ? Number(points) : question.points,
      },
    })

    if (options && Array.isArray(options)) {
      await prisma.questionOption.deleteMany({ where: { questionId: Number(id) } })

      await prisma.questionOption.createMany({
        data: options.map((o: { optionText?: string; optionImage?: string; isCorrect: boolean; order: number }) => ({
          questionId: Number(id),
          optionText: o.optionText || null,
          optionImage: o.optionImage || null,
          isCorrect: o.isCorrect || false,
          order: o.order,
        })),
      })
    }

    const updated = await prisma.question.findUnique({
      where: { id: Number(id) },
      include: { options: { orderBy: { order: 'asc' } } },
    })

    res.json(updated)
  } catch (error) {
    console.error('Update question error:', error)
    res.status(500).json({ error: 'Failed to update question' })
  }
}

export const deleteQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params
    const user = req.user!

    const question = await prisma.question.findUnique({
      where: { id: Number(id) },
      include: { quiz: true },
    })

    if (!question) {
      res.status(404).json({ error: 'Question not found' })
      return
    }

    if (question.quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not your quiz' })
      return
    }

    await prisma.question.delete({ where: { id: Number(id) } })

    const remaining = await prisma.question.findMany({
      where: { quizId: question.quizId },
      orderBy: { order: 'asc' },
    })

    await Promise.all(
      remaining.map((q, i) =>
        prisma.question.update({ where: { id: q.id }, data: { order: i } })
      )
    )

    res.json({ message: 'Question deleted' })
  } catch (error) {
    console.error('Delete question error:', error)
    res.status(500).json({ error: 'Failed to delete question' })
  }
}