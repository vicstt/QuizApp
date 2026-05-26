import { Request, Response } from 'express'
import bcryptjs from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { generateToken } from '../utils/jwt'

const prisma = new PrismaClient()

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, username, firstName, lastName, role } = req.body

    if (!email || !password || !username) {
      res.status(400).json({ error: 'Missing required fields: email, password, username' })
      return
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' })
      return
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    })

    if (existingUser) {
      res.status(409).json({ error: 'User with this email or username already exists' })
      return
    }

    const hashedPassword = await bcryptjs.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        username,
        firstName: firstName || null,
        lastName: lastName || null,
        role: role === 'ORGANIZER' ? 'ORGANIZER' : 'PARTICIPANT',
      },
    })

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    })

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      token,
    })
  } catch (error) {
    console.error('Register error:', error)
    res.status(500).json({ error: 'Registration failed' })
  }
}

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' })
      return
    }

    const user = await prisma.user.findUnique({ where: { email } })

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const passwordMatch = await bcryptjs.compare(password, user.password)

    if (!passwordMatch) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    })

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
      token,
    })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Login failed' })
  }
}

export const logout = async (_req: Request, res: Response): Promise<void> => {
  res.json({ message: 'Logout successful' })
}

export const getCurrentUser = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' })
      return
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
      },
    })

    if (!user) {
      res.status(404).json({ error: 'User not found' })
      return
    }

    res.json(user)
  } catch (error) {
    console.error('Get current user error:', error)
    res.status(500).json({ error: 'Failed to fetch user' })
  }
}