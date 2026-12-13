const path = require('node:path');

process.env.MONGOMS_DOWNLOAD_DIR ??= path.resolve(
    __dirname,
    'node_modules/.cache/mongodb-memory-server',
);

/** @type {import('jest').Config} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/tests'],
    testMatch: ['**/*.test.ts'],
    transform: {
        '^.+\\.tsx?$': [
            'ts-jest',
            {
                tsconfig: {
                    target: 'ES2022',
                    module: 'NodeNext',
                    moduleResolution: 'NodeNext',
                    esModuleInterop: true,
                    isolatedModules: true,
                    strict: true,
                    skipLibCheck: true,
                    types: ['node', 'jest'],
                },
            },
        ],
    },
};