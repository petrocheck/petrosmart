// backend/routes/nozzle.js
import express from 'express';
import rateLimit from 'express-rate-limit';

import { authenticate } from '../middleware/auth.js';
import {
  getNozzles, getNozzleOptions, createNozzle, updateNozzle, deleteNozzle,
} from '../controllers/nozzleController.js';

const router = express.Router();

const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests. Please slow down.' },
});

router.use(authenticate);

router.get('/',          getNozzles);
router.get('/options',   getNozzleOptions);
router.post('/',         writeLimiter, createNozzle);
router.put('/:id',       writeLimiter, updateNozzle);
router.delete('/:id',    writeLimiter, deleteNozzle);

export default router;