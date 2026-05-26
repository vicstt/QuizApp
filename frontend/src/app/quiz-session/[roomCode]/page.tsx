'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { sessionAPI } from '@/utils/api'
import { initSocket, setupSocketListeners, getSocket } from '@/utils/socket'
import toast from 'react-hot-toast'

interface Question {
  id: number
  order: number
  type: string
  questionText: string
  imageUrl?: string
  points: number
  timeLimit?: number
  totalQuestions?: number
  correctAnswer?: string
  options: any[]
}

interface Participant {
  id: number
  username: string
  score: number
  rank?: number
}

export default function QuizSession() {
  const router = useRouter()
  const params = useParams()
  const { user, token } = useAuthStore()
  const roomCode = (params.roomCode as string).toUpperCase()

  const [session, setSession] = useState<any>(null)
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOptions, setSelectedOptions] = useState<number[]>([])
  const [textAnswer, setTextAnswer] = useState('')
  const [answered, setAnswered] = useState(false)
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [quizFinished, setQuizFinished] = useState(false)

  useEffect(() => {
    if (!user || !token) {
      router.push('/login')
      return
    }
    fetchSession()
    initializeSocket()

    return () => {
    }
  }, [roomCode])

  const fetchSession = async () => {
    try {
      const response = await sessionAPI.getByCode(roomCode)
      setSession(response.data)
      setParticipants(response.data.participants || [])
    } catch (error: any) {
      toast.error('Квиз не найден')
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  const initializeSocket = () => {
    const socket = initSocket(token!)

    socket.emit('join_quiz', {
      roomCode,
      token,
    })

    setupSocketListeners(socket, {
      onQuizStarted: () => {
        toast.success('Квиз начался!')
      },
      onQuestionShow: (question: Question) => {
        setCurrentQuestion(question)
        setSelectedOptions([])
        setTextAnswer('')
        setAnswered(false)
        setQuizFinished(false)
      },
      onAnswerReceived: (data: any) => {
        setAnswered(true)
        if (data.isCorrect) {
          toast.success(`✅ Правильно! +${data.pointsEarned} баллов!`)
        } else {
          toast.error('❌ Неправильный ответ')
        }
      },
      onLeaderboardUpdate: (data: any) => {
        setLeaderboard(data.leaderboard || [])
      },
      onQuizEnded: (data: any) => {
        setQuizFinished(true)
        setCurrentQuestion(null)
        setLeaderboard(data.leaderboard || [])
        toast.success('🏆 Квиз завершён!')
        setTimeout(() => {
          router.push(`/quiz-results/${roomCode}`)
        }, 3000)
      },
    })

    socket.on('participant_joined', (data: any) => {
      setParticipants(data.participants || [])
    })

    socket.on('error', (data: any) => {
      toast.error(data.message || 'Ошибка')
    })
  }

  const handleSubmitAnswer = () => {
    if (answered) return

    if (currentQuestion?.type === 'TEXT') {
      if (!textAnswer.trim()) {
        toast.error('Введите ответ')
        return
      }
    } else {
      if (selectedOptions.length === 0) {
        toast.error('Выберите вариант ответа')
        return
      }
    }

    const socket = getSocket()
    if (!socket) {
      toast.error('Нет подключения')
      return
    }

    socket.emit('submit_answer', {
      roomCode,
      questionId: currentQuestion?.id,
      selectedOptions,
      textAnswer: currentQuestion?.type === 'TEXT' ? textAnswer : undefined,
      userId: user?.id,
    })
    setAnswered(true)
  }

  const handleStartQuiz = () => {
    const socket = getSocket()
    if (!socket) return
    socket.emit('start_quiz', { roomCode })
  }

  const handleNextQuestion = () => {
    const socket = getSocket()
    if (!socket) return
    socket.emit('next_question', { roomCode })
  }

  const handleFinishQuiz = () => {
    if (!window.confirm('Завершить квиз?')) return
    const socket = getSocket()
    if (!socket) return
    socket.emit('finish_quiz', { roomCode })
    setTimeout(() => {
      router.push(`/quiz-results/${roomCode}`)
    }, 1500)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-600 text-xl">Загрузка...</p>
      </div>
    )
  }

  const isOrganizer = user?.role === 'ORGANIZER'
  const isLastQuestion =
    currentQuestion &&
    currentQuestion.order + 1 === currentQuestion.totalQuestions

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow p-4 mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">{session?.quiz?.title || 'Квиз'}</h1>
            <p className="text-gray-500 text-sm">Код: {roomCode}</p>
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Выход
          </button>
        </div>

        {/* Quiz finished screen */}
        {quizFinished && (
          <div className="bg-white rounded-lg shadow p-12 text-center mb-6">
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="text-3xl font-bold mb-2">Квиз завершён!</h2>
            <p className="text-gray-500">Переход к результатам...</p>
          </div>
        )}

        {!quizFinished && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2">
              {isOrganizer ? (
                // Organizer View
                <div className="bg-white rounded-lg shadow p-6">
                  <h2 className="text-xl font-bold mb-4">Управление сессией</h2>

                  {!currentQuestion ? (
                    <div className="text-center py-12">
                      <p className="text-gray-500 mb-6">Квиз не запущен</p>
                      <button
                        onClick={handleStartQuiz}
                        className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold text-lg"
                      >
                        Запустить квиз
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="bg-blue-50 rounded-lg p-6 mb-6">
                        <p className="text-sm text-gray-500 mb-2">
                          Вопрос {currentQuestion.order + 1} из {currentQuestion.totalQuestions}
                        </p>
                        <h3 className="text-2xl font-bold mb-4">{currentQuestion.questionText}</h3>

                        {currentQuestion.imageUrl && (
                          <img
                            src={currentQuestion.imageUrl}
                            alt="Question"
                            className="max-h-64 mx-auto mb-4 rounded"
                          />
                        )}

                        {currentQuestion.options?.length > 0 && (
                          <div className="space-y-2">
                            {currentQuestion.options.map((option: any, idx: number) => (
                              <div
                                key={option.id}
                                className={`p-3 rounded border ${
                                  option.isCorrect
                                    ? 'bg-green-100 border-green-400'
                                    : 'bg-white border-gray-200'
                                }`}
                              >
                                {option.optionText || `Вариант ${idx + 1}`}
                                {option.isCorrect && (
                                  <span className="ml-2 text-green-600 font-semibold">✓ Правильный</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {currentQuestion.type === 'TEXT' && currentQuestion.correctAnswer && (
                          <div className="mt-4 p-3 bg-green-100 rounded border border-green-400">
                            <span className="font-semibold">Правильный ответ: </span>
                            {currentQuestion.correctAnswer}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={isLastQuestion ? handleFinishQuiz : handleNextQuestion}
                        className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold mb-3"
                      >
                        {isLastQuestion ? '🏁 Завершить квиз' : '➡️ Следующий вопрос'}
                      </button>

                      <button
                        onClick={handleFinishQuiz}
                        className="w-full px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold"
                      >
                        Завершить досрочно
                      </button>
                    </div>
                  )}

                  <div className="mt-8 pt-6 border-t">
                    <h3 className="font-bold mb-4">Участники ({participants.length})</h3>
                    {participants.length === 0 ? (
                      <p className="text-gray-400 text-sm">Нет участников</p>
                    ) : (
                      <div className="space-y-2">
                        {participants.map((p: any) => (
                          <div key={p.id} className="flex justify-between items-center p-2 border rounded">
                            <span>{p.username || p.user?.username || '—'}</span>
                            <span className="font-semibold">{p.score || 0} баллов</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                // Participant View
                <div className="bg-white rounded-lg shadow p-6">
                  {!currentQuestion ? (
                    <div className="text-center py-12">
                      <div className="text-5xl mb-4">⏳</div>
                      <p className="text-gray-500 text-lg">Ожидание начала квиза...</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-gray-500 mb-2">
                        Вопрос {currentQuestion.order + 1} из {currentQuestion.totalQuestions}
                      </p>
                      <h2 className="text-2xl font-bold mb-6">{currentQuestion.questionText}</h2>

                      {currentQuestion.imageUrl && (
                        <img
                          src={currentQuestion.imageUrl}
                          alt="Question"
                          className="max-h-64 mx-auto mb-6 rounded"
                        />
                      )}

                      {currentQuestion.type === 'TEXT' ? (
                        <div className="mb-6">
                          <label className="block text-sm font-medium mb-2">Ваш ответ</label>
                          <input
                            type="text"
                            value={textAnswer}
                            onChange={(e) => setTextAnswer(e.target.value)}
                            disabled={answered}
                            placeholder="Введите ответ"
                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-600 focus:outline-none disabled:bg-gray-100"
                          />
                        </div>
                      ) : (
                        <div className="space-y-3 mb-6">
                          {currentQuestion.options?.map((option: any) => (
                            <label
                              key={option.id}
                              className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition ${
                                selectedOptions.includes(option.id)
                                  ? 'border-blue-600 bg-blue-50'
                                  : 'border-gray-300 hover:border-gray-400'
                              } ${answered ? 'cursor-not-allowed opacity-70' : ''}`}
                            >
                              <input
                                type={currentQuestion.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                                name={`question-${currentQuestion.id}`}
                                checked={selectedOptions.includes(option.id)}
                                onChange={(e) => {
                                  if (answered) return
                                  if (e.target.checked) {
                                    if (currentQuestion.type === 'MULTIPLE_CHOICE') {
                                      setSelectedOptions([...selectedOptions, option.id])
                                    } else {
                                      setSelectedOptions([option.id])
                                    }
                                  } else {
                                    setSelectedOptions(selectedOptions.filter((id) => id !== option.id))
                                  }
                                }}
                                className="w-4 h-4"
                                disabled={answered}
                              />
                              <span className="ml-3">{option.optionText || `Вариант ${option.order + 1}`}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      <button
                        onClick={handleSubmitAnswer}
                        disabled={answered}
                        className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 font-semibold text-lg transition"
                      >
                        {answered ? '✅ Ответ отправлен' : 'Отправить ответ'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Leaderboard */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Лидерборд</h2>
              {(leaderboard.length > 0 ? leaderboard : participants).length === 0 ? (
                <p className="text-gray-400 text-sm">Нет данных</p>
              ) : (
                <div className="space-y-2">
                  {(leaderboard.length > 0 ? leaderboard : participants)
                    .sort((a: any, b: any) => (b.score || 0) - (a.score || 0))
                    .map((p: any, idx: number) => (
                      <div
                        key={p.id || idx}
                        className={`flex justify-between items-center p-3 rounded ${
                          idx === 0 ? 'bg-yellow-50 border border-yellow-300' : 'bg-gray-50'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-gray-500 mr-2">#{idx + 1}</span>
                          <span>{p.username || p.user?.username || '—'}</span>
                        </div>
                        <span className="font-bold text-lg">{p.score || 0}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}