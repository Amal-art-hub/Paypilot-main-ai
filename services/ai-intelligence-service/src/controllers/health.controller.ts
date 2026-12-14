import type { Request, Response } from 'express';
import type { HealthResponse } from '@paypilot/shared';

export const getHealth = (_req: Request, res: Response): void => {
  const body: HealthResponse = {
    status: 'ok',
    service: 'ai-intelligence-service',
    timestamp: new Date().toISOString(),
  };
  res.status(200).json(body);
};
