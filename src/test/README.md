# TTS API Service - Comprehensive Testing Suite

This directory contains a comprehensive testing suite for the TTS API Service, covering all aspects of functionality, performance, and reliability as specified in the requirements.

## Test Structure

### 📁 Test Organization

```
src/test/
├── README.md                           # This documentation
├── setup.ts                           # Global test setup and configuration
├── test-config.ts                     # Test environment configurations
├── test-runner.ts                     # Comprehensive test suite runner
├── test-data.ts                       # Test data and fixtures
├── mocks.ts                          # Mock services and utilities
├── integration/                       # Integration tests
│   └── aws-services.integration.test.ts
├── e2e/                              # End-to-end tests
│   └── tts-workflow.e2e.test.ts
└── performance/                       # Performance tests
    └── latency-throughput.performance.test.ts
```

## Test Categories

### 🔧 Unit Tests
- **Location**: Individual `*.test.ts` files alongside source code
- **Purpose**: Test individual functions, classes, and modules in isolation
- **Coverage**: All services, utilities, validation, and error handling
- **Run Command**: `npm run test:unit`

### 🔗 Integration Tests
- **Location**: `src/test/integration/`
- **Purpose**: Test interactions between different services and AWS components
- **Coverage**: AWS Polly, S3, Redis cache, service integrations
- **Run Command**: `npm run test:integration`

### 🌐 End-to-End Tests
- **Location**: `src/test/e2e/`
- **Purpose**: Test complete workflows from API request to response
- **Coverage**: Full TTS pipeline, error scenarios, response formats
- **Run Command**: `npm run test:e2e`

### ⚡ Performance Tests
- **Location**: `src/test/performance/`
- **Purpose**: Validate latency and throughput requirements
- **Coverage**: Response times, concurrent processing, resource utilization
- **Run Command**: `npm run test:performance`

## Requirements Coverage

### Requirement 4.1 - Latency Requirements
- ✅ Response time under 2 seconds for texts < 500 characters
- ✅ Performance measurement and validation
- ✅ Cache performance optimization testing

### Requirement 6.3 - Health Checks and Monitoring
- ✅ Service health validation
- ✅ Metrics collection testing
- ✅ Error rate monitoring

### Requirement 6.4 - Performance Metrics
- ✅ Latency measurement
- ✅ Throughput testing
- ✅ Resource utilization monitoring

## Test Data and Mocks

### Test Data (`test-data.ts`)
- **Text Samples**: Various lengths and complexities
- **Voice Parameters**: All supported combinations
- **Output Formats**: MP3, WAV, OGG with different qualities
- **Invalid Requests**: For error handling validation

### Mock Services (`mocks.ts`)
- **AWS Polly**: Mocked synthesis responses
- **AWS S3**: Mocked upload/download operations
- **Redis**: In-memory cache simulation
- **API Gateway**: Request/response mocking
- **Lambda Context**: Execution environment simulation

## Running Tests

### Quick Commands
```bash
# Run all tests
npm test

# Run specific test suites
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:performance

# Run with coverage
npm run test:coverage

# Run comprehensive suite with detailed reporting
npm run test:comprehensive

# Watch mode for development
npm run test:watch
```

### Advanced Test Runner
```bash
# Run specific suites only
npx ts-node src/test/test-runner.ts --suites unit,integration

# Run with coverage and verbose output
npx ts-node src/test/test-runner.ts --coverage --verbose

# Run without parallel execution
npx ts-node src/test/test-runner.ts --no-parallel
```

## Test Configuration

### Environment Variables
Tests automatically set up mock environment variables:
- `AWS_REGION`: us-east-1
- `S3_BUCKET_NAME`: test-tts-bucket
- `REDIS_HOST`: localhost
- `CLOUDFRONT_DOMAIN`: test-cdn.cloudfront.net

### Timeouts
- **Unit Tests**: 5 seconds
- **Integration Tests**: 15 seconds
- **E2E Tests**: 30 seconds
- **Performance Tests**: 2 minutes

### Performance Thresholds
- **Max Latency**: 2 seconds (per requirement 4.1)
- **Memory Usage**: 50MB for unit tests, 200MB for E2E
- **Concurrent Requests**: Up to 50 for performance tests

## Test Utilities

### Custom Matchers
```typescript
expect(responseTime).toBeWithinRange(0, 2000);
expect(audioUrl).toBeValidUrl();
```

### Performance Utilities
```typescript
const timer = createPerformanceTimer();
// ... execute code ...
const elapsed = timer.elapsed();
```

### Retry Logic
```typescript
await testUtils.retry(async () => {
  // Test code that might need retries
}, 3, 1000);
```

## Coverage Requirements

### Minimum Coverage Targets
- **Statements**: 90%
- **Branches**: 85%
- **Functions**: 95%
- **Lines**: 90%

### Coverage Reports
- **Text Summary**: Console output
- **HTML Report**: `coverage/lcov-report/index.html`
- **LCOV**: `coverage/lcov.info`

## Continuous Integration

### Pre-commit Hooks
```bash
# Run linting and basic tests
npm run lint
npm run test:unit
```

### CI Pipeline
```bash
# Full test suite with coverage
npm run test:comprehensive
```

## Debugging Tests

### Verbose Output
```bash
npm run test -- --verbose
```

### Debug Specific Test
```bash
npm run test -- --testNamePattern="should handle cache hits"
```

### Debug with Node Inspector
```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

## Performance Benchmarking

### Latency Benchmarks
- **Short Text (< 100 chars)**: < 1 second
- **Medium Text (< 500 chars)**: < 2 seconds
- **Cache Hits**: < 200ms

### Throughput Benchmarks
- **Concurrent Requests**: 10+ simultaneous
- **Memory Efficiency**: < 50MB per request
- **CPU Utilization**: Optimized for Lambda constraints

## Troubleshooting

### Common Issues

1. **AWS SDK Mocking Issues**
   - Ensure `aws-sdk-client-mock` is properly configured
   - Check mock setup in `beforeEach` hooks

2. **Redis Connection Errors**
   - Verify mock Redis client is being used
   - Check environment variable setup

3. **Timeout Errors**
   - Increase timeout for specific test suites
   - Check for infinite loops or hanging promises

4. **Memory Leaks**
   - Ensure proper cleanup in `afterEach` hooks
   - Use `cleanupMocks()` function

### Debug Environment
```bash
# Set debug logging
LOG_LEVEL=debug npm test

# Run single test file
npm test -- src/test/e2e/tts-workflow.e2e.test.ts
```

## Contributing

### Adding New Tests
1. Follow the existing test structure
2. Use appropriate test data from `test-data.ts`
3. Include proper mocking setup
4. Add performance assertions where applicable
5. Update this documentation

### Test Naming Convention
- **Unit Tests**: `*.test.ts`
- **Integration Tests**: `*.integration.test.ts`
- **E2E Tests**: `*.e2e.test.ts`
- **Performance Tests**: `*.performance.test.ts`

### Best Practices
- Use descriptive test names
- Include requirement references in test descriptions
- Mock external dependencies
- Test both success and failure scenarios
- Validate performance requirements
- Clean up resources after tests