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
declare class TestRunner {
    private options;
    private results;
    private startTime;
    constructor(options?: TestRunnerOptions);
    runAllTests(): Promise<void>;
    private runTestSuite;
    private buildJestCommand;
    private extractCoverage;
    private extractErrors;
    private printSummary;
}
export { TestRunner, TestRunnerOptions, TestSuiteResult };
//# sourceMappingURL=test-runner.d.ts.map