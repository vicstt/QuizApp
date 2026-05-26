#!/bin/bash

# Start frontend server
cd frontend

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

# Check if .env.local exists
if [ ! -f ".env.local" ]; then
  echo "Creating .env.local..."
  cat > .env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
EOF
fi

# Start development server
echo "Starting frontend server on port 3000..."
npm run dev
