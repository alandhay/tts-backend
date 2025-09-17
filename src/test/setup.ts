/**
 * Jest test setup file
 */

import { setupEnvironmentMocks, cleanupMocks } from './mocks';

// Global test setup
beforeAll(async () => {
  // Setup environment variables for all tests
  setupEnvironmentMocks();
  
  // Suppress console logs during tests unless LOG_LEVEL is set
  if (!process.env.LOG_LEVEL || process.env.LOG_LEVEL === 'error') {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  }
});

afterAll(async () => {
  // Cleanup code that runs after all tests
  cleanupMocks();
  
  // Restore console methods
  jest.restoreAllMocks();
});

beforeEach(() => {
  // Clear all mocks before each test to ensure clean state
  jest.clearAllMocks();
});

afterEach(() => {
  // Cleanup after each test
  cleanupMocks();
});

// Global test configuration
jest.setTimeout(10000); // 10 second default timeout

// Mock AWS SDK clients globally
jest.mock('@aws-sdk/client-polly');
jest.mock('@aws-sdk/client-s3');
jest.mock('redis');

// Extend Jest matchers for better assertions
expect.extend({
  toBeWithinRange(received: number, floor: number, ceiling: number) {
    const pass = received >= floor && received <= ceiling;
    if (pass) {
      return {
        message: () => `expected ${received} not to be within range ${floor} - ${ceiling}`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be within range ${floor} - ${ceiling}`,
        pass: false,
      };
    }
  },
  
  toBeValidUrl(received: string) {
    let pass = false;
    try {
      new URL(received);
      pass = true;
    } catch {
      pass = false;
    }
    
    if (pass) {
      return {
        message: () => `expected ${received} not to be a valid URL`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be a valid URL`,
        pass: false,
      };
    }
  }
});

// Declare custom matchers for TypeScript
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeWithinRange(floor: number, ceiling: number): R;
      toBeValidUrl(): R;
    }
  }
}