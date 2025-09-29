"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.TestValidator = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class TestValidator {
    constructor() {
        this.results = [];
    }
    async validateAllTests() {
        console.log('🔍 Validating test structure...\n');
        const testFiles = this.findTestFiles();
        for (const file of testFiles) {
            await this.validateTestFile(file);
        }
        this.printResults();
    }
    findTestFiles() {
        const testFiles = [];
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
    getTestFilesInDir(dir) {
        const files = [];
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    files.push(...this.getTestFilesInDir(fullPath));
                }
                else if (entry.name.endsWith('.test.ts')) {
                    files.push(fullPath);
                }
            }
        }
        catch (error) {
            console.warn(`Warning: Could not read directory ${dir}`);
        }
        return files;
    }
    async validateTestFile(filePath) {
        const result = {
            file: filePath,
            valid: true,
            errors: [],
            testCount: 0
        };
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            if (!content.includes('describe(')) {
                result.errors.push('No describe blocks found');
                result.valid = false;
            }
            if (!content.includes('it(') && !content.includes('test(')) {
                result.errors.push('No test cases found');
                result.valid = false;
            }
            const testMatches = content.match(/\b(it|test)\s*\(/g);
            result.testCount = testMatches ? testMatches.length : 0;
            if (!content.includes('import')) {
                result.errors.push('No imports found');
            }
            if (content.includes('require(') && !content.includes('import')) {
                result.errors.push('Uses require() instead of import');
            }
            const asyncTests = content.match(/\b(it|test)\s*\([^,]*,\s*async\s*\(/g);
            if (asyncTests && asyncTests.length > 0) {
                const awaitUsage = content.match(/await\s+/g);
                if (!awaitUsage || awaitUsage.length === 0) {
                    result.errors.push('Async tests found but no await usage detected');
                }
            }
        }
        catch (error) {
            result.errors.push(`Failed to read file: ${error}`);
            result.valid = false;
        }
        this.results.push(result);
    }
    printResults() {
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
            if (result.valid)
                validFiles++;
        }
        console.log('='.repeat(50));
        console.log(`📈 Summary: ${validFiles}/${this.results.length} files valid`);
        console.log(`🧪 Total tests found: ${totalTests}`);
        if (validFiles < this.results.length) {
            console.log('\n❌ Some test files have issues. Please fix them before running tests.');
            process.exit(1);
        }
        else {
            console.log('\n✅ All test files are valid!');
        }
    }
}
exports.TestValidator = TestValidator;
if (require.main === module) {
    const validator = new TestValidator();
    validator.validateAllTests().catch(error => {
        console.error('Validation failed:', error);
        process.exit(1);
    });
}
//# sourceMappingURL=validate-tests.js.map