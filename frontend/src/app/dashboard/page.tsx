'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuthStore } from '@/store/auth'
import apiClient from '@/utils/api'
import { toast } from 'react-hot-toast'
import { User, PlayCircle } from 'lucide-react'
import { PlusCircle } from 'lucide-react'

interface Quiz {
  id: number
  title: string
  description: string
  category: string
  difficulty: string
  isPublished: boolean
  _count: { questions: number; sessions: number }
  creator: { username: string; firstName: string }
}

export default function Dashboard() {
  const router = useRouter()
  const { user, token, logout } = useAuthStore()
  const [mounted, setMounted] = useState(false)  
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [loading, setLoading] = useState(true)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [roomCode, setRoomCode] = useState('')

  useEffect(() => {
    setMounted(true)  
  }, [])

  useEffect(() => {
    if (!mounted) return  
    if (!user || !token) {
      router.push('/login')
      return
    }
    fetchQuizzes()
  }, [user, token, router, mounted])  

  if (!mounted || (!user || !token)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-600">Загрузка...</p>
      </div>
    )
  }

  const fetchQuizzes = async () => {
  try {
    const response = await apiClient.get('/api/quizzes')
    const data = response.data
    setQuizzes(Array.isArray(data) ? data : data.quizzes || data.data || [])
  } catch (error: any) {
    console.error('Error fetching quizzes:', error)
    toast.error('Ошибка при загрузке квизов')
  } finally {
    setLoading(false)
  }
}

  const handleJoinQuiz = () => {
    if (!roomCode.trim()) {
      toast.error('Введите код комнаты')
      return
    }
    router.push(`/quiz-player/${roomCode.toUpperCase()}`)
  }

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  if (!user || !token) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-600">Перенаправление на вход...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#1a1b2e]">
      {/* Header */}
      <header className="bg-[#2d2f42] shadow-lg border-b border-[#3a3d55]">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-[#c4b8f5] via-[#7c9df0] to-[#e8a8c8] bg-clip-text text-transparent">
            QuizApp
          </h1>
          <div className="flex items-center gap-4">
            <span className="text-[#e8eaff]">{user?.firstName || user?.username}</span>
            <span className="text-sm bg-[#3d4f7a] text-[#c4b8f5] px-3 py-1 rounded-full">
              {user?.role === 'ORGANIZER' ? 'Организатор' : 'Участник'}
            </span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-gradient-to-r from-[#f0a0a8] to-[#e8b8c0] text-[#1a1b2e] rounded-lg font-semibold hover:from-[#e8b8c0] hover:to-[#f0c8d0] transition-all duration-200 hover:scale-105 shadow-md"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Dashboard Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {user?.role === 'ORGANIZER' && (
            <Link href="/quiz-builder/new">
              <div className="group bg-gradient-to-br from-[#2d2f42] to-[#232538] border border-[#3a3d55] rounded-xl p-6 cursor-pointer transition-all duration-300 hover:scale-105 hover:border-[#7c9df0] shadow-lg hover:shadow-xl">
                <PlusCircle
                  size={56}
                  className="mb-3 text-[#7c9df0] group-hover:scale-110 transition-transform duration-300"
                />
                <h3 className="text-xl font-bold bg-gradient-to-r from-[#7c9df0] to-[#a898e8] bg-clip-text text-transparent">
                  Создать квиз
                </h3>
                <p className="text-[#b7bad9] text-sm mt-2">Начните создавать новый квиз</p>
              </div>
            </Link>
          )}

          {user?.role === 'PARTICIPANT' && (
            <button
              onClick={() => setShowJoinModal(true)}
              className="group bg-gradient-to-br from-[#2d2f42] to-[#232538] border border-[#3a3d55] rounded-xl p-6 cursor-pointer transition-all duration-300 hover:scale-105 hover:border-[#8bcfaa] shadow-lg hover:shadow-xl text-left w-full"
            >
              <PlayCircle
                size={56}
                className="mb-3 text-[#8bcfaa] group-hover:scale-110 transition-transform duration-300"
              />
              <h3 className="text-xl font-bold bg-gradient-to-r from-[#8bcfaa] to-[#a8e0c0] bg-clip-text text-transparent">
                Присоединиться
              </h3>
              <p className="text-[#b7bad9] text-sm mt-2">Введите код комнаты</p>
            </button>
          )}

          <Link href="/profile">
            <div className="group bg-gradient-to-br from-[#2d2f42] to-[#232538] border border-[#3a3d55] rounded-xl p-6 cursor-pointer transition-all duration-300 hover:scale-105 hover:border-[#a898e8] shadow-lg hover:shadow-xl">
              <User
                size={56}
                className="mb-3 text-[#c4b8f5] group-hover:scale-110 transition-transform duration-300"
              />
              <h3 className="text-xl font-bold bg-gradient-to-r from-[#a898e8] to-[#c4b8f5] bg-clip-text text-transparent">
                Профиль
              </h3>
              <p className="text-[#b7bad9] text-sm mt-2">История и статистика</p>
            </div>
          </Link>
        </div>

        {/* Quizzes List */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">
            {user?.role === 'ORGANIZER' ? 'Мои квизы' : 'Доступные квизы'}
          </h2>

          {loading ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Загрузка...</p>
            </div>
          ) : quizzes.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">
                {user?.role === 'ORGANIZER'
                  ? 'Вы еще не создали ни одного квиза'
                  : 'Нет доступных квизов'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {quizzes.map((quiz) => (
                <div key={quiz.id} className="border rounded-lg p-4 hover:shadow-lg transition">
                  <h3 className="font-bold text-lg mb-2">{quiz.title}</h3>
                  <p className="text-gray-600 text-sm mb-3">{quiz.description}</p>
                  <div className="flex gap-2 mb-3 flex-wrap">
                    {quiz.category && (
                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                        {quiz.category}
                      </span>
                    )}
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                      {quiz.difficulty}
                    </span>
                    {!quiz.isPublished && (
                      <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded">
                        Черновик
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-600 mb-4">
                    Вопросов: {quiz._count.questions} | Сессий: {quiz._count.sessions}
                  </div>

                  {user?.role === 'ORGANIZER' ? (
                    <div className="flex gap-2">
                      <Link href={`/quiz-builder/${quiz.id}`} className="flex-1">
                        <button className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200">
                          Редактировать
                        </button>
                      </Link>
                      <Link href={`/quiz-start/${quiz.id}`} className="flex-1">
                        <button className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200">
                          Запустить
                        </button>
                      </Link>
                    </div>
                  ) : (
                    <Link href={`/quiz-player/${quiz.id}`}>
                      <button className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
                        Пройти квиз
                      </button>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Join Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Присоединиться к квизу</h2>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Введите код комнаты"
              maxLength={6}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex gap-2">
              <button
                onClick={handleJoinQuiz}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                Присоединиться
              </button>
              <button
                onClick={() => setShowJoinModal(false)}
                className="flex-1 px-4 py-2 bg-gray-300 text-gray-800 rounded-lg hover:bg-gray-400"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
