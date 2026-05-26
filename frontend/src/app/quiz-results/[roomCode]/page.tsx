'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { sessionAPI } from '@/utils/api'
import toast from 'react-hot-toast'

interface Result {
  rank: number
  userId: number
  username: string
  score: number
}

export default function QuizResults() {
  const router = useRouter()
  const params = useParams()
  const { user, token } = useAuthStore()
  const roomCode = (params.roomCode as string).toUpperCase()

  const [session, setSession] = useState<any>(null)
  const [results, setResults] = useState<Result[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user || !token) {
      router.push('/login')
      return
    }

    fetchSessionResults()
  }, [user, token, router, roomCode])

  const fetchSessionResults = async () => {
    try {
      const response = await sessionAPI.getByCode(roomCode)
      setSession(response.data)

      const participants = response.data.participants || []
      const sortedResults = participants
        .map((p: any, idx: number) => ({
          rank: idx + 1,
          userId: p.userId,
          username: p.user?.firstName || p.user?.username || 'Unknown',
          score: p.score,
        }))
        .sort((a: Result, b: Result) => b.score - a.score)

      setResults(sortedResults)
    } catch (error: any) {
      toast.error('Ошибка при загрузке результатов')
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Загрузка результатов...</div>
  }

  const userResult = results.find((r) => r.userId === user?.id)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-xl p-8 mb-8 text-center">
          <h1 className="text-4xl font-bold mb-2">🎉 Квиз завершён!</h1>
          <p className="text-xl text-gray-600 mb-4">{session?.quiz?.title}</p>

          {userResult && (
            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg p-6 mb-6">
              <p className="text-sm uppercase tracking-widest">Ваш результат</p>
              <p className="text-5xl font-bold my-2">#{userResult.rank}</p>
              <p className="text-2xl">
                {userResult.score} <span className="text-lg">баллов</span>
              </p>
            </div>
          )}
        </div>

        {/* Leaderboard */}
        <div className="bg-white rounded-lg shadow-xl p-8 mb-8">
          <h2 className="text-3xl font-bold mb-6">Итоговые результаты</h2>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-gray-300">
                  <th className="text-left py-4 px-4 font-semibold">Место</th>
                  <th className="text-left py-4 px-4 font-semibold">Участник</th>
                  <th className="text-right py-4 px-4 font-semibold">Баллы</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result, idx) => (
                  <tr
                    key={result.userId}
                    className={`border-b transition ${
                      result.userId === user?.id
                        ? 'bg-blue-50 font-semibold'
                        : idx % 2 === 0
                          ? 'bg-white'
                          : 'bg-gray-50'
                    }`}
                  >
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">
                          {result.rank === 1 ? '🥇' : result.rank === 2 ? '🥈' : result.rank === 3 ? '🥉' : `#${result.rank}`}
                        </span>
                        {result.userId === user?.id && <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">You</span>}
                      </div>
                    </td>
                    <td className="py-4 px-4">{result.username}</td>
                    <td className="text-right py-4 px-4 font-bold text-lg">{result.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <p className="text-gray-600 mb-2">Всего участников</p>
            <p className="text-4xl font-bold text-blue-600">{results.length}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <p className="text-gray-600 mb-2">Первое место</p>
            <p className="text-2xl font-bold">{results[0]?.username || 'N/A'}</p>
            <p className="text-xl text-green-600">{results[0]?.score || 0} баллов</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <p className="text-gray-600 mb-2">Средний результат</p>
            <p className="text-4xl font-bold text-yellow-600">
              {results.length > 0
                ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length)
                : 0}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-4 justify-center">
          <button
            onClick={() => router.push('/dashboard')}
            className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
          >
            Вернуться в Dashboard
          </button>
          {user?.role === 'ORGANIZER' && (
            <button
              onClick={() => router.push('/quiz-builder/new')}
              className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
            >
              Создать новый квиз
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
