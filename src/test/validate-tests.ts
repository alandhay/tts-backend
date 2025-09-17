/**
 * Test validation script to check test structure
 */

import * as fs from 'fs';
import * as path from 'path';

interface TestValidationResult {
  file: string;
  valid: boolean;
  errors: string[];
  testCount: number;
}

class TestValidator {
  private results: TestValidationResult[] = [];

  async validateAllTests(): Promise<void> {
    console.log('🔍 Validating test structure...\n');

    const testFiles = this.findTestFiles();
    
    for (const file of testFiles) {
      await this.validateTestFile(file);
    }

    this.printResults();
  }

  private findTestFiles(): string[] {
    const testFiles: string[] = [];
    
    const searchDirs = [
      'src/test',
      'src/handlers',
      'src/services',
      'src/monitoring',
      'src/errors'
    ];

    for (const dir of searchDirs) {
      if (fs.existsSync(dir)) {
        const files = this.getTestFilesInDir(dir);
        testFiles.push(...files);
      }
    }

    return testFiles;
  }

  private getTestFilesInDir(dir: string): string[] {
    const files: string[] = [];
    
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          files.push(...this.getTestFilesInDir(fullPath));
        } else if (entry.name.endsWith('.test.ts')) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.warn(`Warning: Could not read directory ${dir}`);
    }

    return files;
  }

  private async validateTestFile(filePath: string): Promise<void> {
    const result: TestValidationResult = {
      file: filePath,
      valid: true,
      errors: [],
      testCount: 0
    };

    try {
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Check for basic test structure
      if (!content.includes('describe(')) {
        result.errors.push('No describe blocks found');
        result.valid = false;
      }

      if (!content.includes('it(') && !content.includes('test(')) {
        result.errors.push('No test cases found');
        result.valid = false;
      }

      // Count test cases
      const testMatches = content.match(/\b(it|test)\s*\(/g);
      result.testCount = testMatches ? testMatches.length : 0;

      // Check for imports
      if (!content.includes('import')) {
        result.errors.push('No imports found');
      }

      // Check for TypeScript syntax issues
      if (content.includes('require(') && !content.includes('import')) {
        result.errors.push('Uses require() instead of import');
      }

      // Check for async/await usage
      const asyncTests = content.match(/\b(it|test)\s*\([^,]*,\s*async\s*\(/g);
      if (asyncTests && asyncTests.length > 0) {
        // Check if await is used properly
        const awaitUsage = content.match(/await\s+/g);
        if (!awaitUsage || awaitUsage.length === 0) {
          result.errors.push('Async tests found but no await usage detected');
        }
      }

    } catch (error) {
      result.errors.push(`Failed to read file: ${error}`);
      result.valid = false;
    }

    this.results.push(result);
  }

  private printResults(): void {
    console.log('📊 Test Validation Results');
    console.log('='.repeat(50));

    let totalTests = 0;
    let validFiles = 0;

    for (const result of this.results) {
      const status = result.valid ? '✅' : '❌';
      const testInfo = result.testCount > 0 ? ` (${result.testCount} tests)` : '';
      
      console.log(`${status} ${result.file}${testInfo}`);
      
      if (!result.valid) {
        result.errors.forEach(error => {
          console.log(`   └─ ${error}`);
        });
      }

      totalTests += result.testCount;
      if (result.valid) validFiles++;
    }

    console.log('='.repeat(50));
    console.log(`📈 Summary: ${validFiles}/${this.results.length} files valid`);
    console.log(`🧪 Total tests found: ${totalTests}`);

    if (validFiles < this.results.length) {
      console.log('\n❌ Some test files have issues. Please fix them before running tests.');
      process.exit(1);
    } else {
      console.log('\n✅ All test files are valid!');
    }
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new TestValidator();
  validator.validateAllTests().catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
  });
}

export { TestValidator };