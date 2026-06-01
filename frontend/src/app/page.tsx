'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuthStore } from '../store/auth'

export default function Home() {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)

  useEffect(() => {
    if (user) {
      router.push('/dashboard')
    }
  }, [user, router])

  if (user) {
    return null
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center max-w-2xl">
        <h1 className="text-5xl font-bold mb-4 text-gray-800">QuizApp</h1>
        <p className="text-xl text-gray-600 mb-4">
          Интерактивное приложение для проведения квизов
        </p>
        <p className="text-lg text-gray-500 mb-12">
          Создавайте квизы, приглашайте участников и смотрите результаты в реальном времени!
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/login">
            <button className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-lg font-semibold transition h-12 flex items-center">
              Вход
            </button>
          </Link>
          <Link href="/register">
            <button className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 text-lg font-semibold transition h-12 flex items-center">
              Регистрация
            </button>
          </Link>
        </div>
      </div>
    </main>
  )
}
