import { describe, expect, it, vi } from 'vitest';
import { formatInr, paiseToRupeesInput, rupeesToPaise } from '../src/lib/currency';
import { toLocalInputFromUtc, toUtcIsoFromLocal } from '../src/lib/datetime';
import { ApiError, apiRequest } from '../src/lib/api/client';

describe('Currency utilities', () => {
  it('formats integer INR paise accurately with Indian locale', () => {
    expect(formatInr(0)).toBe('Free');
    expect(formatInr(79900)).toBe('₹799.00');
    expect(formatInr(129050)).toBe('₹1,290.50');
  });

  it('converts rupee strings to integer paise without floating-point drift', () => {
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(rupeesToPaise('450')).toBe(45000);
    expect(rupeesToPaise('0.00')).toBe(0);
    expect(rupeesToPaise('12.345')).toBeNull();
    expect(rupeesToPaise('-10')).toBeNull();
    expect(rupeesToPaise('abc')).toBeNull();
    expect(paiseToRupeesInput(79900)).toBe('799.00');
  });
});

describe('Datetime utilities', () => {
  it('round-trips local datetime-local input and UTC ISO strings', () => {
    const iso = toUtcIsoFromLocal('2026-12-25T18:30');
    expect(iso).not.toBeNull();
    expect(iso!.endsWith('Z')).toBe(true);

    const localBack = toLocalInputFromUtc(iso!);
    expect(localBack).toBe('2026-12-25T18:30');
  });
});

describe('API client', () => {
  it('sends credentials: include and parses structured backend ApiError', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'INSUFFICIENT_SEATS',
            message: 'Not enough seats available',
          },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/api/events/1/book', { method: 'POST', body: { tickets: 2 } })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'INSUFFICIENT_SEATS',
      message: 'Not enough seats available',
      isNetworkError: false,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/1/book',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    );
    vi.unstubAllGlobals();
  });

  it('distinguishes network failures from HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(apiRequest('/api/auth/me')).rejects.toSatisfy(
      (err: unknown) => err instanceof ApiError && err.isNetworkError === true,
    );
    vi.unstubAllGlobals();
  });
});
