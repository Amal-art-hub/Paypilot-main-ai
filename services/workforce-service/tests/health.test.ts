import request from 'supertest';
import app from '../src/app';

describe('workforce-service health endpoints', () => {
  it('GET /health returns 200 and service status', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'workforce-service',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /unknown-route returns 404', async () => {
    const res = await request(app).get('/unknown-route');

    expect(res.status).toBe(404);
  });
});
