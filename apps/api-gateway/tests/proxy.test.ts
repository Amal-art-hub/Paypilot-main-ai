import request from 'supertest';
import app from '../src/app';

describe('API Gateway proxy routes', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('forwards POST /api/auth/register to identity-service', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ token: 'jwt-token', user: { email: 'a@b.com' } }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    );
    globalThis.fetch = fetchMock;

    const res = await request(app)
      .post('/api/auth/register')
      .send({ companyName: 'Acme', adminName: 'Amal', email: 'a@b.com', password: 'Password123!' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBe('jwt-token');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:4001/auth/register',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('returns 502 BAD_GATEWAY when downstream service is unreachable', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await request(app).get('/api/employees');

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('BAD_GATEWAY');
  });
});
