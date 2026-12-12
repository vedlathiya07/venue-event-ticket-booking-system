import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Polyfill window.scrollTo and window.scroll for jsdom (which throws "Not implemented")
if (typeof window !== 'undefined') {
  const noop = () => {};
  // Unconditionally replace - jsdom's implementation throws
  window.scrollTo = noop;
  window.scroll = noop;
}

afterEach(() => {
  cleanup();
});
