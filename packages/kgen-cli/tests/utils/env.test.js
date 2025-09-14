/**
 * Tests for Environment Utilities
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  captureEnvironment,
  getTarEnvironment,
  getKgenVersion,
  compareEnvironments,
  setDeterministicEnvironment,
  getEnvironmentFingerprint
} from '../../src/utils/env.js';

describe('Environment Utilities', () => {
  let originalEnv;

  beforeEach(() => {
    // Save original environment
    originalEnv = { ...process.env };
  });

  afterEach(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  describe('captureEnvironment', () => {
    it('should capture deterministic environment state', () => {
      const env = captureEnvironment();

      expect(env).toHaveProperty('locale');
      expect(env).toHaveProperty('timezone');
      expect(env).toHaveProperty('node', process.version);
      expect(env).toHaveProperty('platform', process.platform);
      expect(env).toHaveProperty('arch', process.arch);
      expect(env).toHaveProperty('timestamp', '0');
      expect(env).toHaveProperty('random', 'deterministic');
      expect(env).toHaveProperty('hermetic');
      expect(env).toHaveProperty('user', 'anonymous');
      expect(env).toHaveProperty('hostname', 'localhost');
      expect(env).toHaveProperty('cwd', '/workspace');
    });

    it('should use environment variables when available', () => {
      process.env.LC_ALL = 'en_US.UTF-8';
      process.env.TZ = 'America/New_York';

      const env = captureEnvironment();

      expect(env.locale).toBe('en_US.UTF-8');
      expect(env.timezone).toBe('America/New_York');
    });

    it('should use defaults when environment variables not set', () => {
      delete process.env.LC_ALL;
      delete process.env.LANG;
      delete process.env.TZ;

      const env = captureEnvironment();

      expect(env.locale).toBe('C');
      expect(env.timezone).toBe('UTC');
    });

    it('should detect CI environment', () => {
      delete process.env.CI;
      delete process.env.GITHUB_ACTIONS;
      let env = captureEnvironment();
      expect(env.hermetic).toBe(true);

      process.env.CI = 'true';
      env = captureEnvironment();
      expect(env.hermetic).toBe(false);

      delete process.env.CI;
      process.env.GITHUB_ACTIONS = 'true';
      env = captureEnvironment();
      expect(env.hermetic).toBe(false);
    });
  });

  describe('getTarEnvironment', () => {
    it('should return TAR-specific environment', () => {
      const tarEnv = getTarEnvironment();

      expect(tarEnv).toHaveProperty('TZ', 'UTC');
      expect(tarEnv).toHaveProperty('LC_ALL', 'C');
      expect(tarEnv).toHaveProperty('SOURCE_DATE_EPOCH', '0');
      expect(tarEnv).toHaveProperty('TAR_OPTIONS', '--no-xattrs --no-acls --no-fflags');
    });

    it('should include existing environment variables', () => {
      process.env.PATH = '/usr/bin';
      process.env.HOME = '/home/user';

      const tarEnv = getTarEnvironment();

      expect(tarEnv).toHaveProperty('PATH', '/usr/bin');
      expect(tarEnv).toHaveProperty('HOME', '/home/user');
    });

    it('should override with deterministic values', () => {
      process.env.TZ = 'America/New_York';
      process.env.LC_ALL = 'en_US.UTF-8';

      const tarEnv = getTarEnvironment();

      expect(tarEnv.TZ).toBe('UTC');
      expect(tarEnv.LC_ALL).toBe('C');
    });
  });

  describe('getKgenVersion', () => {
    it('should return version string', async () => {
      const version = await getKgenVersion();

      expect(typeof version).toBe('string');
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    });

    it('should return default version if package.json not found', async () => {
      // This test assumes we're not in the root directory
      const originalCwd = process.cwd;
      process.cwd = () => '/non/existent/path';

      const version = await getKgenVersion();

      expect(version).toBe('1.0.0');

      process.cwd = originalCwd;
    });
  });

  describe('compareEnvironments', () => {
    it('should detect identical environments', () => {
      const env1 = {
        locale: 'C',
        timezone: 'UTC',
        node: 'v18.0.0',
        platform: 'linux',
        arch: 'x64'
      };

      const env2 = { ...env1 };

      const result = compareEnvironments(env1, env2);

      expect(result.compatible).toBe(true);
      expect(result.differences).toHaveLength(0);
    });

    it('should detect locale differences', () => {
      const env1 = { locale: 'C' };
      const env2 = { locale: 'en_US.UTF-8' };

      const result = compareEnvironments(env1, env2);

      expect(result.compatible).toBe(false);
      expect(result.differences).toHaveLength(1);
      expect(result.differences[0]).toEqual({
        field: 'locale',
        env1: 'C',
        env2: 'en_US.UTF-8'
      });
    });

    it('should detect timezone differences', () => {
      const env1 = { timezone: 'UTC' };
      const env2 = { timezone: 'America/New_York' };

      const result = compareEnvironments(env1, env2);

      expect(result.compatible).toBe(false);
      expect(result.differences).toContainEqual({
        field: 'timezone',
        env1: 'UTC',
        env2: 'America/New_York'
      });
    });

    it('should compare Node major version only', () => {
      const env1 = { node: 'v18.0.0' };
      const env2 = { node: 'v18.1.0' };

      const result = compareEnvironments(env1, env2);

      expect(result.compatible).toBe(true);

      const env3 = { node: 'v20.0.0' };
      const result2 = compareEnvironments(env1, env3);

      expect(result2.compatible).toBe(false);
    });

    it('should detect platform and arch differences', () => {
      const env1 = { platform: 'linux', arch: 'x64' };
      const env2 = { platform: 'darwin', arch: 'arm64' };

      const result = compareEnvironments(env1, env2);

      expect(result.compatible).toBe(false);
      expect(result.differences).toHaveLength(2);
    });
  });

  describe('setDeterministicEnvironment', () => {
    it('should set deterministic environment variables', () => {
      delete process.env.LC_ALL;
      delete process.env.TZ;
      delete process.env.SOURCE_DATE_EPOCH;
      delete process.env.NO_COLOR;
      delete process.env.FORCE_COLOR;

      setDeterministicEnvironment();

      expect(process.env.LC_ALL).toBe('C');
      expect(process.env.TZ).toBe('UTC');
      expect(process.env.SOURCE_DATE_EPOCH).toBe('0');
      expect(process.env.NO_COLOR).toBe('1');
      expect(process.env.FORCE_COLOR).toBe('0');
    });

    it('should not override existing LC_ALL', () => {
      process.env.LC_ALL = 'en_US.UTF-8';

      setDeterministicEnvironment();

      expect(process.env.LC_ALL).toBe('en_US.UTF-8');
    });

    it('should not override existing TZ', () => {
      process.env.TZ = 'America/New_York';

      setDeterministicEnvironment();

      expect(process.env.TZ).toBe('America/New_York');
    });

    it('should always set color variables', () => {
      process.env.NO_COLOR = '0';
      process.env.FORCE_COLOR = '1';

      setDeterministicEnvironment();

      expect(process.env.NO_COLOR).toBe('1');
      expect(process.env.FORCE_COLOR).toBe('0');
    });
  });

  describe('getEnvironmentFingerprint', () => {
    it('should generate consistent fingerprint', () => {
      const fp1 = getEnvironmentFingerprint();
      const fp2 = getEnvironmentFingerprint();

      expect(fp1).toBe(fp2);
    });

    it('should include platform and architecture', () => {
      const fingerprint = getEnvironmentFingerprint();

      expect(fingerprint).toContain(process.platform);
      expect(fingerprint).toContain(process.arch);
    });

    it('should include Node major version', () => {
      const fingerprint = getEnvironmentFingerprint();
      const majorVersion = process.version.split('.')[0];

      expect(fingerprint).toContain(majorVersion);
    });

    it('should indicate hermetic status', () => {
      delete process.env.CI;
      delete process.env.GITHUB_ACTIONS;

      let fingerprint = getEnvironmentFingerprint();
      expect(fingerprint).toContain('hermetic');

      process.env.CI = 'true';
      fingerprint = getEnvironmentFingerprint();
      expect(fingerprint).toContain('open');
    });

    it('should extract language from locale', () => {
      process.env.LC_ALL = 'en_US.UTF-8';
      const fingerprint = getEnvironmentFingerprint();

      expect(fingerprint).toContain('en_US');
    });
  });
});