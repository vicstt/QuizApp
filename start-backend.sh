#!/bin/bash

# Start backend server
cd backend

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
  echo "Installing backend dependencies..."
  npm install
fi

# Check if .env exists, if not create from .env.example
if [ ! -f ".env" ]; then
  echo "Creating .env from .env.example..."
  cp .env.example .env
fi

# Run database migrations
echo "Running database migrations..."
npm run prisma:migrate || true

# Start development server
echo "Starting backend server on port 5000..."
npm run dev
