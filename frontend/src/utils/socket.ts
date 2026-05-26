import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

let socket: Socket | null = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
    
    socket.on('connect', () => {
      console.log('Socket.IO connected:', socket?.id);
    });
    
    socket.on('disconnect', () => {
      console.log('Socket.IO disconnected');
    });
    
    socket.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
    });
  }
  return socket;
};

export const setupSocketListeners = (socket: Socket, callbacks: {
  onQuizStarted?: () => void
  onQuestionShow?: (question: any) => void
  onAnswerReceived?: (data: any) => void
  onQuizEnded?: (results: any) => void
  onLeaderboardUpdate?: (leaderboard: any) => void
}) => {
  socket.off('quiz_started')
  socket.off('question_show')
  socket.off('answer_received')
  socket.off('quiz_ended')
  socket.off('leaderboard_update')

  if (callbacks.onQuizStarted) socket.on('quiz_started', callbacks.onQuizStarted)
  if (callbacks.onQuestionShow) socket.on('question_show', callbacks.onQuestionShow)
  if (callbacks.onAnswerReceived) socket.on('answer_received', callbacks.onAnswerReceived)
  if (callbacks.onQuizEnded) socket.on('quiz_ended', callbacks.onQuizEnded)
  if (callbacks.onLeaderboardUpdate) socket.on('leaderboard_update', callbacks.onLeaderboardUpdate)
}

export const initSocket = (_token?: string) => getSocket();

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};