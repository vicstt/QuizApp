import { Request, Response } from 'express'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// ✅ НОВАЯ ФУНКЦИЯ ДЛЯ ДОБАВЛЕНИЯ ВОПРОСА
export const addQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { quizId } = req.params
    const user = req.user!
    const { type, questionText, imageUrl, points, order, correctAnswer, options } = req.body

    console.log('📝 Adding question:', { type, questionText, imageUrl, points, order, correctAnswer, options })

    const quiz = await prisma.quiz.findUnique({
      where: { id: Number(quizId) },
    })

    if (!quiz || quiz.creatorId !== user.userId) {
      res.status(403).json({ error: 'Not authorized' })
      return
    }

    // Создаем вопрос
    const question = await prisma.question.create({
      data: {
        quizId: Number(quizId),
        type: type,
        questionText,
        imageUrl: imageUrl || null,
        points: points || 1,
        order: order || 0,
        correctAnswer: (type === 'TEXT' || type === 'IMAGE') ? correctAnswer : null,
      },
    })

    // Если есть варианты ответов (для MULTIPLE_CHOICE и IMAGE_CHOICE)
    if (options && Array.isArray(options) && options.length > 0) {
      await prisma.questionOption.createMany({
        data: options.map((o: any, idx: number) => ({
          questionId: question.id,
          optionText: o.optionText || null,
          isCorrect: o.isCorrect || false,
          order: o.order !== undefined ? o.order : idx,
        })),
      })
    }

    const result = await prisma.question.findUnique({
      where: { id: question.id },
      include: { options: { orderBy: { order: 'asc' } } },
    })

    res.status(201).json(result)
  } catch (error) {
    console.error('Add question error:', error)
    res.status(500).json({ error: 'Failed to add question' })
  }
}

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

    // Для IMAGE_CHOICE не сохраняем correctAnswer
    let finalCorrectAnswer = question.correctAnswer
    if (type === 'TEXT' || type === 'IMAGE') {
      finalCorrectAnswer = correctAnswer !== undefined ? correctAnswer : question.correctAnswer
    } else if (type === 'MULTIPLE_CHOICE' || type === 'IMAGE_CHOICE') {
      finalCorrectAnswer = null
    }

    await prisma.question.update({
      where: { id: Number(id) },
      data: {
        type: type ?? question.type,
        questionText: questionText ?? question.questionText,
        imageUrl: imageUrl !== undefined ? imageUrl : question.imageUrl,
        correctAnswer: finalCorrectAnswer,
        points: points ? Number(points) : question.points,
      },
    })

    // Обновление вариантов ответов
    if (options !== undefined && Array.isArray(options)) {
      await prisma.questionOption.deleteMany({ where: { questionId: Number(id) } })

      if (options.length > 0) {
        await prisma.questionOption.createMany({
          data: options.map((o: any, idx: number) => ({
            questionId: Number(id),
            optionText: o.optionText || null,
            isCorrect: o.isCorrect || false,
            order: o.order !== undefined ? o.order : idx,
          })),
        })
      }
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

    // Сначала удаляем варианты ответов
    await prisma.questionOption.deleteMany({ where: { questionId: Number(id) } })
    
    // Потом удаляем вопрос
    await prisma.question.delete({ where: { id: Number(id) } })

    // Перенумеровываем оставшиеся вопросы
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