export interface DashboardWidget {
    type: 'metric' | 'log' | 'number';
    title: string;
    properties: any;
    width?: number;
    height?: number;
    x?: number;
    y?: number;
}
export interface DashboardConfig {
    name: string;
    widgets: DashboardWidget[];
}
export declare function createDashboardConfig(environment: string, region: string, functionName: string, apiGatewayName: string): DashboardConfig;
export interface AlarmConfig {
    name: string;
    description: string;
    metricName: string;
    namespace: string;
    statistic: string;
    threshold: number;
    comparisonOperator: string;
    evaluationPeriods: number;
    period: number;
    dimensions?: Record<string, string>;
}
export declare function createAlarmConfigs(environment: string, functionName: string): AlarmConfig[];
//# sourceMappingURL=dashboard-config.d.ts.map