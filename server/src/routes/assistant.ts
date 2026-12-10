import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection';
import { attachOptionalUser } from '../middleware/auth';
import { AGENT_TOOL_DECLARATIONS } from '../services/agentTools';
import { runAccommodationAssistant } from '../services/assistant';

export const assistantRouter = Router();

const querySchema = z.object({
  query: z.string().min(2).max(800),
  sessionId: z.string().max(100).optional()
});

assistantRouter.get('/tools', (_req, res) => {
  res.json({ tools: AGENT_TOOL_DECLARATIONS });
});

assistantRouter.post('/query', attachOptionalUser, async (req, res, next) => {
  try {
    const data = querySchema.parse(req.body);
    const db = getDb();
    const result = await runAccommodationAssistant(
      db,
      data.query,
      req.user?.id || null,
      data.sessionId
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});
