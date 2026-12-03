// Auth routes, mounted at /api/auth in app.js.
import { Router } from 'express';
import { login, me, register } from '../controllers/auth.controller.js';
import auth from '../middleware/auth.js';
import { loginLimiter, registerLimiter } from '../middleware/authRateLimit.js';

const router = Router();

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.get('/me', auth, me);

export default router;
