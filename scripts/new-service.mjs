import fs from 'node:fs';
import path from 'node:path';

const [, , name, portArg] = process.argv;

if (!name || !portArg || Number.isNaN(Number(portArg))) {
  console.error('Usage: node scripts/new-service.mjs <service-name> <port>');
  process.exit(1);
}

const port = Number(portArg);
const dir = path.join('services', name);

if (fs.existsSync(dir)) {
  console.error(`Service already exists: ${dir}`);
  process.exit(1);
}

const write = (rel, content) => {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

write(
  'package.json',
  JSON.stringify(
    {
      name: `@paypilot/${name}`,
      version: '1.0.0',
      private: true,
      type: 'commonjs',
      main: 'dist/server.js',
      scripts: {
        dev: 'tsx watch src/server.ts',
        build: 'tsc -p tsconfig.json',
        start: 'node dist/server.js',
        test: 'jest',
        lint: 'eslint src tests',
        'check-types': 'tsc -p tsconfig.json --noEmit',
      },
      dependencies: {
        '@paypilot/shared': '^1.0.0',
        cors: '^2.8.6',
        dotenv: '^16.0.3',
        express: '^5.3.0',
      },
      devDependencies: {
        '@repo/eslint-config': '*',
        '@types/cors': '^2.8.19',
        '@types/express': '^5.0.6',
        '@types/jest': '^30.0.0',
        '@types/node': '^26.6.12',
        jest: '^30.3.0',
        supertest: '^7.2.2',
        '@types/supertest': '^7.2.3',
        'ts-jest': '^29.4.6',
        tsx: '^4.23.15',
        typescript: '~6.0.3',
      },
    },
    null,
    2,
  ) + '\n',
);

write(
  'tsconfig.json',
  JSON.stringify(
    {
      extends: '../../packages/tsconfig/tsconfig.base.json',
      compilerOptions: {
        rootDir: 'src',
        outDir: 'dist',
      },
      include: ['src'],
    },
    null,
    2,
  ) + '\n',
);

write(
  'eslint.config.mjs',
  `import { config } from '@repo/eslint-config/base';\n\nexport default config;\n`,
);

write('.env.example', `PORT=${port}\n`);

write(
  'src/app.ts',
  `import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.routes';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/health', healthRouter);

export default app;
`,
);

write(
  'src/server.ts',
  `import 'dotenv/config';
import app from './app';

const PORT = Number(process.env.PORT) || ${port};

app.listen(PORT, () => {
  console.log('[${name}] running on http://localhost:' + PORT);
});
`,
);

write(
  'src/routes/health.routes.ts',
  `import { Router } from 'express';
import { getHealth } from '../controllers/health.controller';

const router = Router();

router.get('/', getHealth);

export default router;
`,
);

write(
  'src/controllers/health.controller.ts',
  `import type { Request, Response } from 'express';
import type { HealthResponse } from '@paypilot/shared';

export const getHealth = (_req: Request, res: Response): void => {
  const body: HealthResponse = {
    status: 'ok',
    service: '${name}',
    timestamp: new Date().toISOString(),
  };
  res.status(200).json(body);
};
`,
);

write(
  'jest.config.cjs',
  `/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  transform: {
    '^.+\\\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          rootDir: '.',
          isolatedModules: true,
          types: ['node', 'jest'],
        },
      },
    ],
  },
};
`,
);

write(
  'tests/health.test.ts',
  `import request from 'supertest';
import app from '../src/app';

describe('${name} health endpoints', () => {
  it('GET /health returns 200 and service status', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      service: '${name}',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /unknown-route returns 404', async () => {
    const res = await request(app).get('/unknown-route');

    expect(res.status).toBe(404);
  });
});
`,
);

for (const empty of ['src/services/.gitkeep', 'src/models/.gitkeep']) {
  write(empty, '');
}

console.log(`Created ${dir} (port ${port}). Next: run "npm install" from the repo root.`);
