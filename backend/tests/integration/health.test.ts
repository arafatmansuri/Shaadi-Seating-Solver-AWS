import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';

describe('health endpoints', () => {
  it('preserves the root status route using the standard response envelope', async () => {
    const response = await request(createApp()).get('/');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
      message: 'Server is running!',
    });
  });

  it('returns application status without requiring database access', async () => {
    const response = await request(createApp()).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
      message: 'Application is healthy',
    });
  });

  it('returns database status when the connectivity check succeeds', async () => {
    const databaseCheck = vi.fn<() => Promise<void>>().mockResolvedValue();
    const response = await request(createApp(databaseCheck)).get('/api/v1/health/database');

    expect(databaseCheck).toHaveBeenCalledOnce();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok', database: 'connected' },
      message: 'Database is healthy',
    });
  });

  it('returns a sanitized unavailable response when the database check fails', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const databaseCheck = vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(new Error('connection string secret'));
    const response = await request(createApp(databaseCheck)).get('/api/v1/health/database');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection is unavailable',
      },
    });
    expect(response.text).not.toContain('connection string secret');
    expect(errorLog).toHaveBeenCalledOnce();
  });

  it('uses the standard response for unknown routes and malformed JSON', async () => {
    const app = createApp();
    const notFound = await request(app).get('/not-a-route');
    const malformedJson = await request(app)
      .post('/api/v1/health')
      .set('content-type', 'application/json')
      .send('{');

    expect(notFound.status).toBe(404);
    expect(notFound.body.success).toBe(false);
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.body.error.code).toBe('INVALID_JSON');
  });
});
