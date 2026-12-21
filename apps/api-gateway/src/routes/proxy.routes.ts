import { Router, type Request, type Response } from 'express';

const router = Router();

function getTargets() {
  const identityUrl = process.env.IDENTITY_SERVICE_URL || 'http://127.0.0.1:4001';
  const workforceUrl = process.env.WORKFORCE_SERVICE_URL || 'http://127.0.0.1:4002';
  const payrollUrl = process.env.PAYROLL_SERVICE_URL || 'http://127.0.0.1:4003';

  return [
    { prefix: '/auth', targetBase: `${identityUrl}/auth` },
    { prefix: '/departments', targetBase: `${workforceUrl}/departments` },
    { prefix: '/designations', targetBase: `${workforceUrl}/designations` },
    { prefix: '/employees', targetBase: `${workforceUrl}/employees` },
    { prefix: '/attendance', targetBase: `${workforceUrl}/attendance` },
    { prefix: '/leaves', targetBase: `${workforceUrl}/leaves` },
    { prefix: '/salary-structures', targetBase: `${payrollUrl}/salary-structures` },
    { prefix: '/payroll', targetBase: `${payrollUrl}/payroll` },
    { prefix: '/salary-revisions', targetBase: `${payrollUrl}/salary-revisions` },
  ];
}

async function forwardRequest(req: Request, res: Response, targetBase: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (req.headers.authorization) headers.authorization = req.headers.authorization;

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  if (hasBody && req.body !== undefined) headers['content-type'] = 'application/json';

  try {
    const upstream = await fetch(`${targetBase}${req.url}`, {
      method: req.method,
      headers,
      body: hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined,
    });
    const text = await upstream.text();
    res
      .status(upstream.status)
      .type(upstream.headers.get('content-type') || 'application/json')
      .send(text);
  } catch {
    res
      .status(502)
      .json({ error: { code: 'BAD_GATEWAY', message: 'Target service is unavailable' } });
  }
}

for (const { prefix, targetBase } of getTargets()) {
  router.use(prefix, (req, res) => void forwardRequest(req, res, targetBase));
}

export default router;
