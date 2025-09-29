"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mocks_1 = require("./mocks");
beforeAll(async () => {
    (0, mocks_1.setupEnvironmentMocks)();
    if (!process.env.LOG_LEVEL || process.env.LOG_LEVEL === 'error') {
        jest.spyOn(console, 'log').mockImplementation(() => { });
        jest.spyOn(console, 'info').mockImplementation(() => { });
        jest.spyOn(console, 'warn').mockImplementation(() => { });
    }
});
afterAll(async () => {
    (0, mocks_1.cleanupMocks)();
    jest.restoreAllMocks();
});
beforeEach(() => {
    jest.clearAllMocks();
});
afterEach(() => {
    (0, mocks_1.cleanupMocks)();
});
jest.setTimeout(10000);
jest.mock('@aws-sdk/client-polly');
jest.mock('@aws-sdk/client-s3');
jest.mock('redis');
expect.extend({
    toBeWithinRange(received, floor, ceiling) {
        const pass = received >= floor && received <= ceiling;
        if (pass) {
            return {
                message: () => `expected ${received} not to be within range ${floor} - ${ceiling}`,
                pass: true,
            };
        }
        else {
            return {
                message: () => `expected ${received} to be within range ${floor} - ${ceiling}`,
                pass: false,
            };
        }
    },
    toBeValidUrl(received) {
        let pass = false;
        try {
            new URL(received);
            pass = true;
        }
        catch {
            pass = false;
        }
        if (pass) {
            return {
                message: () => `expected ${received} not to be a valid URL`,
                pass: true,
            };
        }
        else {
            return {
                message: () => `expected ${received} to be a valid URL`,
                pass: false,
            };
        }
    }
});
//# sourceMappingURL=setup.js.map