'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { sessionAPI } from '@/utils/api'
import toast from 'react-hot-toast'

export default function QuizPlayer() {
  const router = useRouter()
  const params = useParams()
  const { user, token } = useAuthStore()
  const roomCode = (params.roomCode as string).toUpperCase()

  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<any>(null)

  useEffect(() => {
    if (!user || !token) {
      router.push('/login')
      return
    }

    joinQuiz()
  }, [user, token, router, roomCode])

  const joinQuiz = async () => {
    try {
      const sessionResponse = await sessionAPI.getByCode(roomCode)
      const sessionId = sessionResponse.data.id

      await sessionAPI.join(sessionId)
      
      router.push(`/quiz-session/${roomCode}`)
    } catch (error: any) {
      toast.error('Не удалось присоединиться к квизу: ' + (error.response?.data?.error || 'Ошибка'))
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center">
        <div className="mb-4 text-5xl">⏳</div>
        <p className="text-xl text-gray-600">Подключение к квизу...</p>
      </div>
    </div>
  )
}
