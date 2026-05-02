import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// Todas as rotas exigem ADMIN
router.use(authenticate, authorize([Role.ADMIN]));

// GET /api/users
router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
    res.json(users);
  } catch {
    res.status(500).json({ message: 'Erro ao listar usuários.' });
  }
});

// POST /api/users
router.post('/', async (req: Request, res: Response): Promise<void> => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    res.status(400).json({ message: 'Nome, email e senha são obrigatórios.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: 'Senha deve ter ao menos 6 caracteres.' });
    return;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    res.status(400).json({ message: 'Email inválido.' });
    return;
  }

  try {
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      res.status(409).json({ message: 'Email já cadastrado.' });
      return;
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role: role ?? Role.FISCAL },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    });
    res.status(201).json(user);
  } catch {
    res.status(500).json({ message: 'Erro ao criar usuário.' });
  }
});

// PUT /api/users/:id
router.put('/:id', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { name, email, role } = req.body;

  try {
    const user = await prisma.user.update({
      where: { id },
      data: { name, email, role },
      select: { id: true, name: true, email: true, role: true, active: true, updatedAt: true },
    });
    res.json(user);
  } catch {
    res.status(500).json({ message: 'Erro ao atualizar usuário.' });
  }
});

// PATCH /api/users/:id/toggle
router.patch('/:id/toggle', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  try {
    const current = await prisma.user.findUnique({ where: { id }, select: { active: true } });
    if (!current) {
      res.status(404).json({ message: 'Usuário não encontrado.' });
      return;
    }

    const user = await prisma.user.update({
      where: { id },
      data: { active: !current.active },
      select: { id: true, name: true, active: true },
    });
    res.json(user);
  } catch {
    res.status(500).json({ message: 'Erro ao alterar status do usuário.' });
  }
});

// PUT /api/users/:id/reset-password
router.put('/:id/reset-password', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const { password } = req.body;

  if (!password) {
    res.status(400).json({ message: 'Nova senha é obrigatória.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: 'Senha deve ter ao menos 6 caracteres.' });
    return;
  }

  try {
    const hashedPassword = bcrypt.hashSync(password, 10);
    await prisma.user.update({ where: { id }, data: { password: hashedPassword } });
    res.json({ message: 'Senha redefinida com sucesso.' });
  } catch {
    res.status(500).json({ message: 'Erro ao redefinir senha.' });
  }
});

export default router;
