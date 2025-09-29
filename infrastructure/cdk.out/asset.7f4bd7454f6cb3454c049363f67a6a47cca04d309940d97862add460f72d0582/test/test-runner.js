"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TestRunner = void 0;
const child_process_1 = require("child_process");
class TestRunner {
    constructor(options = {}) {
        this.options = options;
        this.results = [];
        this.startTime = 0;
    }
    async runAllTests() {
        console.log('🚀 Starting comprehensive TTS API test suite...\n');
        this.startTime = Date.now();
        const testSuites = this.options.suites || [
            'unit',
            'integration',
            'e2e',
            'performance'
        ];
        for (const suite of testSuites) {
            await this.runTestSuite(suite);
        }
        this.printSummary();
    }
    async runTestSuite(suiteName) {
        console.log(`📋 Running ${suiteName} tests...`);
        const startTime = Date.now();
        try {
            const command = this.buildJestCommand(suiteName);
            const output = (0, child_process_1.execSync)(command, {
                encoding: 'utf8',
                stdio: this.options.verbose ? 'inherit' : 'pipe'
            });
            const duration = Date.now() - startTime;
            const coverage = this.extractCoverage(output);
            this.results.push({
                name: suiteName,
                passed: true,
                duration,
                coverage
            });
            console.log(`✅ ${suiteName} tests passed (${duration}ms)\n`);
        }
        catch (error) {
            const duration = Date.now() - startTime;
            const errors = this.extractErrors(error.stdout || error.message);
            this.results.push({
                name: suiteName,
                passed: false,
                duration,
                errors
            });
            console.log(`❌ ${suiteName} tests failed (${duration}ms)`);
            if (this.options.verbose) {
                console.log(error.stdout || error.message);
            }
            console.log();
        }
    }
    buildJestCommand(suiteName) {
        const baseCommand = 'npx jest';
        const options = [];
        switch (suiteName) {
            case 'unit':
                options.push('--testPathPattern=".*\\.test\\.ts$"');
                options.push('--testPathIgnorePatterns="integration|e2e|performance"');
                break;
            case 'integration':
                options.push('--testPathPattern="integration.*\\.test\\.ts$"');
                break;
            case 'e2e':
                options.push('--testPathPattern="e2e.*\\.test\\.ts$"');
                break;
            case 'performance':
                options.push('--testPathPattern="performance.*\\.test\\.ts$"');
                options.push('--testTimeout=30000');
                break;
        }
        if (this.options.coverage) {
            options.push('--coverage');
            options.push('--coverageReporters=text-summary');
        }
        if (!this.options.verbose) {
            options.push('--silent');
        }
        if (this.options.parallel !== false) {
            options.push('--maxWorkers=50%');
        }
        return `${baseCommand} ${options.join(' ')}`;
    }
    extractCoverage(output) {
        const coverageMatch = output.match(/All files[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*(\d+\.?\d*)/);
        return coverageMatch ? parseFloat(coverageMatch[1]) : undefined;
    }
    extractErrors(output) {
        const errors = [];
        const lines = output.split('\n');
        let inErrorSection = false;
        for (const line of lines) {
            if (line.includes('FAIL') || line.includes('Error:')) {
                inErrorSection = true;
            }
            if (inErrorSection && line.trim()) {
                errors.push(line.trim());
            }
            if (line.includes('Test Suites:') || line.includes('Tests:')) {
                inErrorSection = false;
            }
        }
        return errors.slice(0, 10);
    }
    printSummary() {
        const totalDuration = Date.now() - this.startTime;
        const passedSuites = this.results.filter(r => r.passed).length;
        const totalSuites = this.results.length;
        console.log('📊 Test Suite Summary');
        console.log('='.repeat(50));
        this.results.forEach(result => {
            const status = result.passed ? '✅' : '❌';
            const coverage = result.coverage ? ` (${result.coverage}% coverage)` : '';
            console.log(`${status} ${result.name}: ${result.duration}ms${coverage}`);
            if (!result.passed && result.errors) {
                result.errors.slice(0, 3).forEach(error => {
                    console.log(`   └─ ${error}`);
                });
            }
        });
        console.log('='.repeat(50));
        console.log(`📈 Results: ${passedSuites}/${totalSuites} suites passed`);
        console.log(`⏱️  Total time: ${totalDuration}ms`);
        if (this.options.coverage) {
            const avgCoverage = this.results
                .filter(r => r.coverage !== undefined)
                .reduce((sum, r) => sum + (r.coverage || 0), 0) /
                this.results.filter(r => r.coverage !== undefined).length;
            if (avgCoverage) {
                console.log(`📋 Average coverage: ${avgCoverage.toFixed(1)}%`);
            }
        }
        if (passedSuites < totalSuites) {
            process.exit(1);
        }
    }
}
exports.TestRunner = TestRunner;
if (require.main === module) {
    const args = process.argv.slice(2);
    const options = {};
    if (args.includes('--coverage')) {
        options.coverage = true;
    }
    if (args.includes('--verbose')) {
        options.verbose = true;
    }
    if (args.includes('--no-parallel')) {
        options.parallel = false;
    }
    const suiteIndex = args.findIndex(arg => arg === '--suites');
    if (suiteIndex !== -1 && args[suiteIndex + 1]) {
        options.suites = args[suiteIndex + 1].split(',');
    }
    const runner = new TestRunner(options);
    runner.runAllTests().catch(error => {
        console.error('Test runner failed:', error);
        process.exit(1);
    });
}
//# sourceMappingURL=test-runner.js.map