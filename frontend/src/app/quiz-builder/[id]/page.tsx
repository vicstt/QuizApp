'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { quizAPI } from '@/utils/api'
import toast from 'react-hot-toast'

interface Question {
  id: number
  order: number
  type: 'TEXT' | 'IMAGE' | 'MULTIPLE_CHOICE' | 'IMAGE_CHOICE'
  questionText: string
  imageUrl?: string
  points: number
  options?: QuestionOption[]
  correctAnswer?: string
}

interface QuestionOption {
  id: number
  optionText?: string
  isCorrect: boolean
  order: number
}

export default function QuizBuilder() {
  const router = useRouter()
  const params = useParams()
  const { user, token } = useAuthStore()
  const quizId = params.id as string
  const isNew = quizId === 'new'

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState('MEDIUM')
  const [timeLimit, setTimeLimit] = useState('')
  const [maxParticipants, setMaxParticipants] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(!isNew)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)

  useEffect(() => {
    if (!user || user.role !== 'ORGANIZER') {
      router.push('/dashboard')
      return
    }

    if (!isNew) {
      fetchQuiz()
    }
  }, [user, router, isNew, quizId])

  const fetchQuiz = async () => {
    try {
      const response = await quizAPI.getById(Number(quizId))
      const quiz = response.data
      setTitle(quiz.title)
      setDescription(quiz.description || '')
      setCategory(quiz.category || '')
      setDifficulty(quiz.difficulty)
      setTimeLimit(quiz.timeLimit ? String(quiz.timeLimit) : '')
      setMaxParticipants(quiz.maxParticipants ? String(quiz.maxParticipants) : '')
      setIsPublished(quiz.isPublished)
      setQuestions(quiz.questions || [])
    } catch (error) {
      toast.error('Ошибка при загрузке квиза')
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveQuiz = async () => {
    try {
      const quizData = {
        title,
        description,
        category,
        difficulty,
        timeLimit: timeLimit ? Number(timeLimit) : null,
        maxParticipants: maxParticipants ? Number(maxParticipants) : null,
        isPublished,
      }

      if (isNew) {
        const response = await quizAPI.create(quizData)
        toast.success('Квиз создан!')
        router.push(`/quiz-builder/${response.data.id}`)
      } else {
        await quizAPI.update(Number(quizId), quizData)
        toast.success('Квиз обновлен!')
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Ошибка при сохранении')
    }
  }

  const handleAddQuestion = () => {
    const newQuestion: Question = {
      id: Date.now(),
      order: questions.length,
      type: 'TEXT',
      questionText: '',
      points: 1,
      options: [],
    }
    setEditingQuestion(newQuestion)
  }

  const handleDeleteQuestion = async (questionId: number) => {
    if (!confirm('Вы уверены, что хотите удалить этот вопрос?')) {
      return
    }

    try {
      if (!isNew) {
        const response = await fetch(`http://localhost:5000/api/questions/${questionId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || 'Ошибка при удалении')
        }
      }

      setQuestions(questions.filter(q => q.id !== questionId))
      toast.success('Вопрос удален')
    } catch (error: any) {
      toast.error(error.message || 'Ошибка при удалении вопроса')
    }
  }

  const handleSaveQuestion = async () => {
    if (!editingQuestion?.questionText.trim()) {
      toast.error('Введите текст вопроса')
      return
    }

    // Валидация для TEXT типа
    if (editingQuestion.type === 'TEXT') {
      if (!(editingQuestion as any).correctAnswer?.trim()) {
        toast.error('Введите правильный ответ для текстового вопроса')
        return
      }
    }

    // Валидация для IMAGE типа
    if (editingQuestion.type === 'IMAGE') {
      if (!editingQuestion.imageUrl?.trim()) {
        toast.error('Введите URL изображения')
        return
      }
      if (!(editingQuestion as any).correctAnswer?.trim()) {
        toast.error('Введите правильный ответ для вопроса с изображением')
        return
      }
    }

    // Валидация для MULTIPLE_CHOICE типа
    if (editingQuestion.type === 'MULTIPLE_CHOICE') {
      if (!editingQuestion.options || editingQuestion.options.length === 0) {
        toast.error('Добавьте хотя бы один вариант ответа')
        return
      }
      if (!editingQuestion.options.some((o) => o.isCorrect)) {
        toast.error('Отметьте правильный вариант ответа')
        return
      }
      const validOptions = editingQuestion.options.filter((o) => o.optionText?.trim())
      if (validOptions.length === 0) {
        toast.error('Все варианты должны содержать текст')
        return
      }
    }

    // ✅ НОВАЯ ВАЛИДАЦИЯ для IMAGE_CHOICE типа (картинка + выбор варианта)
    if (editingQuestion.type === 'IMAGE_CHOICE') {
      if (!editingQuestion.imageUrl?.trim()) {
        toast.error('Введите URL изображения')
        return
      }
      if (!editingQuestion.options || editingQuestion.options.length === 0) {
        toast.error('Добавьте хотя бы один вариант ответа')
        return
      }
      if (!editingQuestion.options.some((o) => o.isCorrect)) {
        toast.error('Отметьте правильный вариант ответа')
        return
      }
      const validOptions = editingQuestion.options.filter((o) => o.optionText?.trim())
      if (validOptions.length === 0) {
        toast.error('Все варианты должны содержать текст')
        return
      }
    }

    try {
      if (!isNew) {
        // Для IMAGE_CHOICE не отправляем correctAnswer, только options
        const sendCorrectAnswer = (editingQuestion.type === 'TEXT' || editingQuestion.type === 'IMAGE') 
          ? (editingQuestion as any).correctAnswer 
          : null
        
        await quizAPI.addQuestion(Number(quizId), {
          type: editingQuestion.type,
          questionText: editingQuestion.questionText,
          imageUrl: editingQuestion.imageUrl,
          points: editingQuestion.points,
          order: editingQuestion.order,
          correctAnswer: sendCorrectAnswer,
          options: editingQuestion.options?.map((o, idx) => ({
            optionText: o.optionText || null,
            isCorrect: o.isCorrect,
            order: idx,
          })),
        })
        await fetchQuiz()
      } else {
        setQuestions([...questions, editingQuestion])
      }
      setEditingQuestion(null)
      toast.success('Вопрос добавлен!')
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Ошибка при добавлении вопроса')
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Загрузка...</div>
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-blue-600 hover:underline"
          >
            ← Назад в Dashboard
          </button>
          <button
            onClick={handleSaveQuiz}
            className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            Сохранить
          </button>
        </div>

        {/* Quiz Settings */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-2xl font-bold mb-4">Основные параметры</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Название</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="Название квиза"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Категория</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="Категория"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Описание</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg"
              placeholder="Описание квиза"
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Сложность</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
              >
                <option value="EASY">Легко</option>
                <option value="MEDIUM">Средний</option>
                <option value="HARD">Сложно</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Время (сек)</label>
              <input
                type="number"
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="60"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Макс участников</label>
              <input
                type="number"
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="Без ограничений"
              />
            </div>
          </div>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="rounded"
            />
            <span>Опубликовать квиз</span>
          </label>
        </div>

        {/* Questions */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-bold">Вопросы ({questions.length})</h2>
            <button
              onClick={handleAddQuestion}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              + Добавить вопрос
            </button>
          </div>

          {/* Question Editor Modal */}
          {editingQuestion && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <h3 className="text-xl font-bold mb-4">Редактирование вопроса</h3>

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Тип вопроса</label>
                  <select
                    value={editingQuestion.type}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        type: e.target.value as 'TEXT' | 'IMAGE' | 'MULTIPLE_CHOICE' | 'IMAGE_CHOICE',
                      })
                    }
                    className="w-full px-4 py-2 border rounded-lg"
                  >
                    <option value="TEXT">Текстовый вопрос</option>
                    <option value="IMAGE">Вопрос с изображением</option>
                    <option value="MULTIPLE_CHOICE">Множественный выбор</option>
                    <option value="IMAGE_CHOICE">Множественный выбор с изображением</option>
                  </select>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Текст вопроса</label>
                  <input
                    type="text"
                    value={editingQuestion.questionText}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        questionText: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2 border rounded-lg"
                    placeholder="Введите вопрос"
                  />
                </div>

                {/* Для IMAGE и IMAGE_CHOICE - поле URL изображения */}
                {(editingQuestion.type === 'IMAGE' || editingQuestion.type === 'IMAGE_CHOICE') && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">URL изображения</label>
                    <input
                      type="text"
                      value={editingQuestion.imageUrl || ''}
                      onChange={(e) =>
                        setEditingQuestion({
                          ...editingQuestion,
                          imageUrl: e.target.value,
                        })
                      }
                      className="w-full px-4 py-2 border rounded-lg"
                      placeholder="https://..."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Участник увидит это изображение вместе с вопросом
                    </p>
                  </div>
                )}

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Баллы</label>
                  <input
                    type="number"
                    value={editingQuestion.points}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        points: Number(e.target.value),
                      })
                    }
                    className="w-full px-4 py-2 border rounded-lg"
                    min="1"
                  />
                </div>

                {/* Правильный ответ для TEXT и IMAGE */}
                {(editingQuestion.type === 'TEXT' || editingQuestion.type === 'IMAGE') && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Правильный ответ</label>
                    <input
                      type="text"
                      value={(editingQuestion as any).correctAnswer || ''}
                      onChange={(e) =>
                        setEditingQuestion({
                          ...editingQuestion,
                          correctAnswer: e.target.value,
                        } as any)
                      }
                      className="w-full px-4 py-2 border rounded-lg"
                      placeholder="Введите правильный ответ"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Участник введет ответ текстом, система сравнит с этим значением
                    </p>
                  </div>
                )}

                {/* Варианты ответов для MULTIPLE_CHOICE и IMAGE_CHOICE */}
                {(editingQuestion.type === 'MULTIPLE_CHOICE' || editingQuestion.type === 'IMAGE_CHOICE') && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-3">Варианты ответов</h4>
                    <div className="space-y-3 mb-3 max-h-48 overflow-y-auto">
                      {editingQuestion.options?.map((option, idx) => (
                        <div key={idx} className="flex gap-2 items-center p-3 bg-gray-50 rounded">
                          <div className="flex-1">
                            <input
                              type="text"
                              value={option.optionText || ''}
                              onChange={(e) => {
                                const newOptions = [...(editingQuestion.options || [])]
                                newOptions[idx].optionText = e.target.value
                                setEditingQuestion({
                                  ...editingQuestion,
                                  options: newOptions,
                                })
                              }}
                              placeholder="Текст варианта"
                              className="w-full px-2 py-1 border rounded text-sm"
                            />
                          </div>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={option.isCorrect}
                              onChange={(e) => {
                                const newOptions = [...(editingQuestion.options || [])]
                                newOptions[idx].isCorrect = e.target.checked
                                setEditingQuestion({
                                  ...editingQuestion,
                                  options: newOptions,
                                })
                              }}
                              className="rounded"
                            />
                            <span className="text-sm">Правильно</span>
                          </label>
                          <button
                            onClick={() => {
                              const newOptions = editingQuestion.options?.filter((_, i) => i !== idx) || []
                              setEditingQuestion({
                                ...editingQuestion,
                                options: newOptions,
                              })
                            }}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            Удалить
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        const newOption: QuestionOption = {
                          id: Date.now(),
                          optionText: '',
                          isCorrect: false,
                          order: (editingQuestion.options?.length || 0) + 1,
                        }
                        setEditingQuestion({
                          ...editingQuestion,
                          options: [...(editingQuestion.options || []), newOption],
                        })
                      }}
                      className="w-full px-3 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 text-sm"
                    >
                      + Добавить вариант
                    </button>
                    <p className="text-xs text-gray-500 mt-2">
                      Участник выберет правильный вариант(ы)
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={handleSaveQuestion}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg"
                  >
                    Сохранить
                  </button>
                  <button
                    onClick={() => setEditingQuestion(null)}
                    className="flex-1 px-4 py-2 bg-gray-300 rounded-lg"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Questions List */}
          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div key={q.id} className="border rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">
                      Вопрос {idx + 1}: {q.questionText}
                    </p>
                    <p className="text-sm text-gray-600">
                      Тип: {q.type === 'TEXT' ? 'Текстовый' : q.type === 'IMAGE' ? 'С изображением' : q.type === 'MULTIPLE_CHOICE' ? 'Множественный выбор' : 'Изображение + выбор'} | Баллы: {q.points}
                      {q.imageUrl && <span className="ml-2 text-blue-500">🖼️</span>}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    Удалить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}