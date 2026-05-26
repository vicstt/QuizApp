'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { quizAPI, sessionAPI } from '@/utils/api'
import toast from 'react-hot-toast'

export default function QuizStart() {
  const router = useRouter()
  const params = useParams()
  const { user, token } = useAuthStore()
  const quizId = Number(params.id)

  const [quiz, setQuiz] = useState<any>(null)
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user || user.role !== 'ORGANIZER') {
      router.push('/dashboard')
      return
    }

    fetchQuizAndStart()
  }, [user, router, quizId])

  const fetchQuizAndStart = async () => {
    try {
      const quizResponse = await quizAPI.getById(quizId)
      setQuiz(quizResponse.data)

      if (!quizResponse.data.isPublished) {
        toast.error('Квиз должен быть опубликован')
        router.push('/dashboard')
        return
      }

      const sessionResponse = await sessionAPI.start(quizId)
      setSession(sessionResponse.data)
      toast.success('Сессия создана! Код комнаты: ' + sessionResponse.data.roomCode)
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Ошибка при запуске квиза')
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Загрузка...</div>
  }

  if (!session) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        <h1 className="text-3xl font-bold mb-2 text-center">{quiz.title}</h1>
        <p className="text-gray-600 text-center mb-8">{quiz.description}</p>

        <div className="bg-blue-50 rounded-lg p-6 mb-8 text-center">
          <p className="text-sm text-gray-600 mb-2">Код комнаты</p>
          <p className="text-5xl font-bold text-blue-600 tracking-widest">{session.roomCode}</p>
          <button
            onClick={() => {
              navigator.clipboard.writeText(session.roomCode)
              toast.success('Код скопирован!')
            }}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
          >
            Копировать
          </button>
        </div>

        <div className="space-y-4 mb-8 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Вопросов:</span>
            <span className="font-semibold">{quiz._count.questions}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Сложность:</span>
            <span className="font-semibold">{quiz.difficulty}</span>
          </div>
          {quiz.timeLimit && (
            <div className="flex justify-between">
              <span className="text-gray-600">Время на вопрос:</span>
              <span className="font-semibold">{quiz.timeLimit} сек</span>
            </div>
          )}
        </div>

        <button
          onClick={() => router.push(`/quiz-session/${session.roomCode}`)}
          className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold mb-4"
        >
          Перейти в сессию
        </button>

        <button
          onClick={() => router.push('/dashboard')}
          className="w-full px-6 py-3 bg-gray-300 text-gray-800 rounded-lg hover:bg-gray-400"
        >
          Назад
        </button>
      </div>
    </div>
  )
}
