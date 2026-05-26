import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear auth data on 401
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token')
        localStorage.removeItem('auth-storage')
        // Redirect to login if needed
        if (window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (email: string, password: string, username: string, role: string) =>
    apiClient.post('/api/auth/register', { email, password, username, role }),
  login: (email: string, password: string) =>
    apiClient.post('/api/auth/login', { email, password }),
  logout: () => apiClient.post('/api/auth/logout'),
}

// Quiz API
export const quizAPI = {
  getAll: () => apiClient.get('/api/quizzes'),
  getById: (id: number) => apiClient.get(`/api/quizzes/${id}`),
  create: (data: any) => apiClient.post('/api/quizzes', data),
  update: (id: number, data: any) => apiClient.put(`/api/quizzes/${id}`, data),
  delete: (id: number) => apiClient.delete(`/api/quizzes/${id}`),
  addQuestion: (quizId: number, data: any) =>
    apiClient.post(`/api/quizzes/${quizId}/questions`, data),
}

// Session API
export const sessionAPI = {
  start: (quizId: number) => apiClient.post('/api/sessions/start', { quizId }),
  getByCode: (roomCode: string) => apiClient.get(`/api/sessions/${roomCode}`),
  join: (sessionId: number) => apiClient.post(`/api/sessions/${sessionId}/join`),
  submitAnswer: (sessionId: number, data: any) =>
    apiClient.post(`/api/sessions/${sessionId}/submit`, data),
  getResults: (sessionId: number) => apiClient.get(`/api/sessions/${sessionId}/results`),
  getHistory: () => apiClient.get('/api/sessions/history/user'),
}

// Questions API
export const questionsAPI = {
  update: (id: number, data: any) => apiClient.put(`/api/questions/${id}`, data),
  delete: (id: number) => apiClient.delete(`/api/questions/${id}`),
}

export default apiClient
