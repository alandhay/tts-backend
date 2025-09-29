"use strict";
describe('Test Setup Verification', () => {
    it('should run basic test', () => {
        expect(1 + 1).toBe(2);
    });
    it('should have access to custom matchers', () => {
        expect(1500).toBeWithinRange(1000, 2000);
        expect('https://example.com').toBeValidUrl();
    });
    it('should have environment variables set', () => {
        expect(process.env.AWS_REGION).toBe('us-east-1');
        expect(process.env.S3_BUCKET_NAME).toBe('test-tts-bucket');
    });
});
//# sourceMappingURL=simple.test.js.map