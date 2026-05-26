'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { sessionAPI } from '@/utils/api'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const router = useRouter()
  const { user } = useAuthStore()
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      router.push('/login')
      return
    }
    fetchHistory()
  }, [user, router])

  const fetchHistory = async () => {
    try {
      const response = await sessionAPI.getHistory?.()
      setHistory(response?.data || [])
    } catch (error) {
      toast.error('Ошибка при загрузке истории')
    } finally {
      setLoading(false)
    }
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
          <h1 className="text-3xl font-bold">Профиль</h1>
        </div>

        {/* User Info */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-gray-600 text-sm">Email</p>
              <p className="text-xl font-semibold">{user?.email}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Имя пользователя</p>
              <p className="text-xl font-semibold">{user?.username}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Имя</p>
              <p className="text-xl font-semibold">{user?.firstName || '-'}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Роль</p>
              <p className="text-xl font-semibold">
                {user?.role === 'ORGANIZER' ? 'Организатор' : 'Участник'}
              </p>
            </div>
          </div>
        </div>

        {/* History */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold mb-6">
            {user?.role === 'ORGANIZER' ? 'История проведённых квизов' : 'История участия'}
          </h2>

          {loading ? (
            <p className="text-gray-500">Загрузка...</p>
          ) : history.length === 0 ? (
            <p className="text-gray-500">История пуста</p>
          ) : (
            <div className="space-y-4">
              {history.map((item) => (
                <div key={item.id} className="border rounded-lg p-4 hover:shadow-lg transition">
                  <h3 className="font-bold text-lg">{item.quizTitle}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3 text-sm text-gray-600">
                    <div>
                      <p>Статус</p>
                      <p className="font-semibold text-gray-800">
                        {item.status === 'FINISHED'
                          ? 'Завершен'
                          : item.status === 'IN_PROGRESS'
                          ? 'Идет'
                          : 'Ожидание'}
                      </p>
                    </div>
                    {user?.role === 'ORGANIZER' && (
                      <div>
                        <p>Участников</p>
                        <p className="font-semibold text-gray-800">{item.participantsCount || 0}</p>
                      </div>
                    )}
                    {user?.role === 'PARTICIPANT' && (
                      <div>
                        <p>Баллы</p>
                        <p className="font-semibold text-gray-800">{item.score || 0}</p>
                      </div>
                    )}
                    <div>
                      <p>Дата</p>
                      <p className="font-semibold text-gray-800">
                        {new Date(item.createdAt || item.joinedAt || item.startedAt).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
