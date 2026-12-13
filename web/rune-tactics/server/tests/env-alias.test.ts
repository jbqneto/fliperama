import { describe, expect, it, vi } from 'vitest';
import { envAlias } from '../src/config/envAlias.js';

describe('environment aliases', () => {
  it('uses the old name with one warning, and prefers the new name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const env = { LEGACY_TEST_ALIAS: 'old' };
    expect(envAlias('NEW_TEST_ALIAS', 'LEGACY_TEST_ALIAS', env)).toBe('old');
    expect(envAlias('NEW_TEST_ALIAS', 'LEGACY_TEST_ALIAS', env)).toBe('old');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(envAlias('NEW_TEST_ALIAS', 'LEGACY_TEST_ALIAS', { ...env, NEW_TEST_ALIAS: 'new' })).toBe('new');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
