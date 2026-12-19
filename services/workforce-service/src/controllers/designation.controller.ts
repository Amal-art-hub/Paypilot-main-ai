import type { NextFunction, Response } from 'express';
import {
  createDesignationSchema,
  UnauthorizedError,
  updateDesignationSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  createDesignation,
  deleteDesignation,
  listDesignations,
  updateDesignation,
} from '../services/designation.service';

export async function createDesignationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createDesignationSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid designation data', parsed.error.flatten());
    }

    const designation = await createDesignation(req.user.companyId, parsed.data);
    res.status(201).json({ designation });
  } catch (err) {
    next(err);
  }
}

export async function listDesignationsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const designations = await listDesignations(req.user.companyId);
    res.status(200).json({ designations });
  } catch (err) {
    next(err);
  }
}

export async function updateDesignationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = updateDesignationSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid designation update data', parsed.error.flatten());
    }

    const designationId = String(req.params.id ?? '');
    const designation = await updateDesignation(req.user.companyId, designationId, parsed.data);
    res.status(200).json({ designation });
  } catch (err) {
    next(err);
  }
}

export async function deleteDesignationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const designationId = String(req.params.id ?? '');
    const result = await deleteDesignation(req.user.companyId, designationId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
