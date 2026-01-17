import express from 'express';
import { signup, login } from '../controllers/users-controller.js';
import{ getAllUsers}from '../models/users.js';
const router = express.Router();

// GET ALL USERS
router.get('/users', async (req, res) => {
  try {
    const users = await getAllUsers();
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/signup', signup);
router.post('/login', login);

export default router;


