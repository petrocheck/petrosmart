// backend/routes/rate.js
import express from 'express';
import rateLimit from 'express-rate-limit';

import { authenticate } from '../middleware/auth.js';
import { getTodayRates, addRate, getRateHistory } from '../controllers/rateController.js';

const router = express.Router();

// Same pattern as wizard.js's limiter — generous, but stops abuse
const rateUpdateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests. Please slow down.' },
});

// req.user.pump_id already comes from the JWT via `authenticate` —
// no attachWizardContext needed here, this isn't a wizard-only route.
router.use(authenticate);

// GET  /api/rates/today    → today's rate cards
// POST /api/rates          → bulk update one or more fuel prices
// GET  /api/rates/history  → pivoted rate history table
router.get('/today', getTodayRates);
router.post('/', rateUpdateLimiter, addRate);
router.get('/history', getRateHistory);

export default router;