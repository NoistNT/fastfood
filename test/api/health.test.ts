import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { countMock } = vi.hoisted(() => ({ countMock: vi.fn() }));

vi.mock('@/db/drizzle', () => ({
  db: { $count: (...args: unknown[]) => countMock(...args) },
}));

import { GET } from '@/app/api/health/route';

const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

describe('/api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    countMock.mockResolvedValue(7);
  });

  afterEach(() => {
    errorSpy.mockClear();
  });

  afterAll(() => {
    errorSpy.mockRestore();
  });

  it('returns healthy status and the live database check', async () => {
    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.status).toBe('healthy');
    expect(data).toHaveProperty('timestamp');
    expect(data).toHaveProperty('uptime');
    expect(data).toHaveProperty('version');
    expect(data).toHaveProperty('environment');
    expect(data.database).toEqual({ connected: true, productCount: 7 });
  });

  it('includes required health check fields', async () => {
    const response = await GET();
    const data = await response.json();

    expect(data).toHaveProperty('status');
    expect(data).toHaveProperty('timestamp');
    expect(data).toHaveProperty('uptime');
    expect(typeof data.uptime).toBe('number');
    expect(data).toHaveProperty('version');
    expect(data).toHaveProperty('environment');
  });

  it('returns valid timestamp', async () => {
    const response = await GET();
    const data = await response.json();

    const timestamp = new Date(data.timestamp);
    expect(timestamp).toBeInstanceOf(Date);
    expect(isNaN(timestamp.getTime())).toBe(false);
  });

  it('returns proper content type', async () => {
    const response = await GET();

    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('returns 503 with a generic body and logs when the database fails', async () => {
    countMock.mockRejectedValue(new Error('ECONNREFUSED postgres://secret-host/db'));

    const response = await GET();
    const data = await response.json();
    const raw = JSON.stringify(data);

    expect(response.status).toBe(503);
    expect(data.status).toBe('unhealthy');
    expect(data.database).toEqual({ connected: false });
    expect(raw).not.toContain('ECONNREFUSED');
    expect(raw).not.toContain('secret-host');
    expect(raw).not.toContain('productCount');
    expect(errorSpy).toHaveBeenCalledWith(
      '[health] Database health check failed',
      expect.objectContaining({ errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('secret-host');
  });
});
