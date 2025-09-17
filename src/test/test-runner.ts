/**
 * Comprehensive test suite runner
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

interface TestSuiteResult {
  name: string;
  passed: boolean;
  duration: number;
  coverage?: number;
  errors?: string[];
}

interface TestRunnerOptions {
  suites?: string[];
  coverage?: boolean;
  verbose?: boolean;
  parallel?: boolean;
  timeout?: number;
}

class TestRunner {
  private results: TestSuiteResult[] = [];
  private startTime: number = 0;

  constructor(private options: TestRunnerOptions = {}) {}

  async runAllTests(): Promise<void> {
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

  private async runTestSuite(suiteName: string): Promise<void> {
    console.log(`📋 Running ${suiteName} tests...`);
    const startTime = Date.now();

    try {
      const command = this.buildJestCommand(suiteName);
      const output = execSync(command, { 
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

    } catch (error: any) {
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

  private buildJestCommand(suiteName: string): string {
    const baseCommand = 'npx jest';
    const options: string[] = [];

    // Test pattern based on suite name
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

    // Add coverage if requested
    if (this.options.coverage) {
      options.push('--coverage');
      options.push('--coverageReporters=text-summary');
    }

    // Add other options
    if (!this.options.verbose) {
      options.push('--silent');
    }

    if (this.options.parallel !== false) {
      options.push('--maxWorkers=50%');
    }

    return `${baseCommand} ${options.join(' ')}`;
  }

  private extractCoverage(output: string): number | undefined {
    const coverageMatch = output.match(/All files[^|]*\|[^|]*\|[^|]*\|[^|]*\|[^|]*(\d+\.?\d*)/);
    return coverageMatch ? parseFloat(coverageMatch[1]) : undefined;
  }

  private extractErrors(output: string): string[] {
    const errors: string[] = [];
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
    
    return errors.slice(0, 10); // Limit to first 10 errors
  }

  private printSummary(): void {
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

    // Exit with error code if any tests failed
    if (passedSuites < totalSuites) {
      process.exit(1);
    }
  }
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const options: TestRunnerOptions = {};

  // Parse command line arguments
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

export { TestRunner, TestRunnerOptions, TestSuiteResult };