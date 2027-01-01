import type { NextFunction, Request, Response } from 'express';
import { getPlatformStats } from '../services/platform.service';

export async function getPlatformStatsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const stats = await getPlatformStats();
    res.status(200).json(stats);
  } catch (err) {
    next(err);
  }
}
