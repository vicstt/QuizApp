import { create } from 'zustand'

export interface Question {
  id: number
  quizId: number
  order: number
  type: 'TEXT' | 'IMAGE' | 'MULTIPLE_CHOICE'
  questionText: string
  imageUrl?: string
  points: number
  options?: QuestionOption[]
}

export interface QuestionOption {
  id: number
  questionId: number
  optionText?: string
  optionImage?: string
  isCorrect: boolean
  order: number
}

export interface Quiz {
  id: number
  creatorId: number
  title: string
  description?: string
  category?: string
  difficulty: 'EASY' | 'MEDIUM' | 'HARD'
  timeLimit?: number
  maxParticipants?: number
  isPublished: boolean
  questions?: Question[]
  createdAt: string
  updatedAt: string
}

export interface QuizSession {
  id: number
  quizId: number
  organizerId: number
  roomCode: string
  status: 'WAITING' | 'IN_PROGRESS' | 'FINISHED'
  currentQuestionId?: number
  startedAt?: string
  endedAt?: string
}

interface QuizStore {
  quizzes: Quiz[]
  currentQuiz: Quiz | null
  currentSession: QuizSession | null
  setQuizzes: (quizzes: Quiz[]) => void
  setCurrentQuiz: (quiz: Quiz | null) => void
  setCurrentSession: (session: QuizSession | null) => void
  addQuiz: (quiz: Quiz) => void
  updateQuiz: (id: number, quiz: Partial<Quiz>) => void
  deleteQuiz: (id: number) => void
}

export const useQuizStore = create<QuizStore>((set) => ({
  quizzes: [],
  currentQuiz: null,
  currentSession: null,
  setQuizzes: (quizzes) => set({ quizzes }),
  setCurrentQuiz: (currentQuiz) => set({ currentQuiz }),
  setCurrentSession: (currentSession) => set({ currentSession }),
  addQuiz: (quiz) => set((state) => ({ quizzes: [...state.quizzes, quiz] })),
  updateQuiz: (id, updates) =>
    set((state) => ({
      quizzes: state.quizzes.map((q) => (q.id === id ? { ...q, ...updates } : q)),
    })),
  deleteQuiz: (id) =>
    set((state) => ({
      quizzes: state.quizzes.filter((q) => q.id !== id),
    })),
}))
