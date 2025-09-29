"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDashboardConfig = createDashboardConfig;
exports.createAlarmConfigs = createAlarmConfigs;
function createDashboardConfig(environment, region, functionName, apiGatewayName) {
    const namespace = 'TTS/API';
    return {
        name: `TTS-API-Dashboard-${environment}`,
        widgets: [
            {
                type: 'number',
                title: 'Total Requests (24h)',
                width: 6,
                height: 6,
                x: 0,
                y: 0,
                properties: {
                    metrics: [
                        [namespace, 'RequestCount', { stat: 'Sum', period: 86400 }]
                    ],
                    view: 'singleValue',
                    region,
                    title: 'Total Requests (24h)',
                    setPeriodToTimeRange: true,
                },
            },
            {
                type: 'number',
                title: 'Error Rate (%)',
                width: 6,
                height: 6,
                x: 6,
                y: 0,
                properties: {
                    metrics: [
                        [namespace, 'ErrorCount', { stat: 'Sum' }],
                        [namespace, 'RequestCount', { stat: 'Sum' }]
                    ],
                    view: 'singleValue',
                    region,
                    title: 'Error Rate (%)',
                    setPeriodToTimeRange: true,
                    sparkline: true,
                },
            },
            {
                type: 'number',
                title: 'Avg Latency (ms)',
                width: 6,
                height: 6,
                x: 12,
                y: 0,
                properties: {
                    metrics: [
                        [namespace, 'RequestDuration', { stat: 'Average' }]
                    ],
                    view: 'singleValue',
                    region,
                    title: 'Average Latency (ms)',
                    setPeriodToTimeRange: true,
                    sparkline: true,
                },
            },
            {
                type: 'number',
                title: 'Cache Hit Rate (%)',
                width: 6,
                height: 6,
                x: 18,
                y: 0,
                properties: {
                    metrics: [
                        [namespace, 'CacheHit', { stat: 'Sum' }],
                        [namespace, 'RequestCount', { stat: 'Sum' }]
                    ],
                    view: 'singleValue',
                    region,
                    title: 'Cache Hit Rate (%)',
                    setPeriodToTimeRange: true,
                    sparkline: true,
                },
            },
            {
                type: 'metric',
                title: 'Request Volume',
                width: 12,
                height: 6,
                x: 0,
                y: 6,
                properties: {
                    metrics: [
                        [namespace, 'RequestCount', { stat: 'Sum', label: 'Total Requests' }],
                        [namespace, 'ErrorCount', { stat: 'Sum', label: 'Errors' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Request Volume',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Response Times',
                width: 12,
                height: 6,
                x: 12,
                y: 6,
                properties: {
                    metrics: [
                        [namespace, 'RequestDuration', { stat: 'Average', label: 'Average' }],
                        [namespace, 'RequestDuration', { stat: 'p95', label: 'P95' }],
                        [namespace, 'RequestDuration', { stat: 'p99', label: 'P99' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Response Times (ms)',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Service Health',
                width: 12,
                height: 6,
                x: 0,
                y: 12,
                properties: {
                    metrics: [
                        [namespace, 'ServiceHealth', 'Service', 'polly', { stat: 'Average', label: 'Polly' }],
                        [namespace, 'ServiceHealth', 'Service', 's3', { stat: 'Average', label: 'S3' }],
                        [namespace, 'ServiceHealth', 'Service', 'cache', { stat: 'Average', label: 'Cache' }],
                        [namespace, 'ServiceHealth', 'Service', 'cloudfront', { stat: 'Average', label: 'CloudFront' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Service Health (1=Healthy, 0=Unhealthy)',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0,
                            max: 1
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Service Response Times',
                width: 12,
                height: 6,
                x: 12,
                y: 12,
                properties: {
                    metrics: [
                        [namespace, 'ServiceResponseTime', 'Service', 'polly', { stat: 'Average', label: 'Polly' }],
                        [namespace, 'ServiceResponseTime', 'Service', 's3', { stat: 'Average', label: 'S3' }],
                        [namespace, 'ServiceResponseTime', 'Service', 'cache', { stat: 'Average', label: 'Cache' }],
                        [namespace, 'ServiceResponseTime', 'Service', 'cloudfront', { stat: 'Average', label: 'CloudFront' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Service Response Times (ms)',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Cache Performance',
                width: 12,
                height: 6,
                x: 0,
                y: 18,
                properties: {
                    metrics: [
                        [namespace, 'CacheHit', { stat: 'Sum', label: 'Cache Hits' }],
                        [namespace, 'CacheMiss', { stat: 'Sum', label: 'Cache Misses' }]
                    ],
                    view: 'timeSeries',
                    stacked: true,
                    region,
                    title: 'Cache Performance',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Processing Times',
                width: 12,
                height: 6,
                x: 12,
                y: 18,
                properties: {
                    metrics: [
                        [namespace, 'TotalProcessingTime', { stat: 'Average', label: 'Total Processing' }],
                        [namespace, 'PollyDuration', { stat: 'Average', label: 'Polly Synthesis' }],
                        [namespace, 'S3UploadDuration', { stat: 'Average', label: 'S3 Upload' }],
                        [namespace, 'CacheCheckDuration', { stat: 'Average', label: 'Cache Check' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Processing Times (ms)',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Lambda Performance',
                width: 12,
                height: 6,
                x: 0,
                y: 24,
                properties: {
                    metrics: [
                        ['AWS/Lambda', 'Duration', 'FunctionName', functionName, { stat: 'Average', label: 'Duration' }],
                        ['AWS/Lambda', 'Errors', 'FunctionName', functionName, { stat: 'Sum', label: 'Errors' }],
                        ['AWS/Lambda', 'Throttles', 'FunctionName', functionName, { stat: 'Sum', label: 'Throttles' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Lambda Performance',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Lambda Invocations',
                width: 12,
                height: 6,
                x: 12,
                y: 24,
                properties: {
                    metrics: [
                        ['AWS/Lambda', 'Invocations', 'FunctionName', functionName, { stat: 'Sum', label: 'Invocations' }],
                        ['AWS/Lambda', 'ConcurrentExecutions', 'FunctionName', functionName, { stat: 'Maximum', label: 'Concurrent' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'Lambda Invocations',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'API Gateway Metrics',
                width: 12,
                height: 6,
                x: 0,
                y: 30,
                properties: {
                    metrics: [
                        ['AWS/ApiGateway', 'Count', 'ApiName', apiGatewayName, { stat: 'Sum', label: 'Requests' }],
                        ['AWS/ApiGateway', '4XXError', 'ApiName', apiGatewayName, { stat: 'Sum', label: '4XX Errors' }],
                        ['AWS/ApiGateway', '5XXError', 'ApiName', apiGatewayName, { stat: 'Sum', label: '5XX Errors' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'API Gateway Metrics',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'API Gateway Latency',
                width: 12,
                height: 6,
                x: 12,
                y: 30,
                properties: {
                    metrics: [
                        ['AWS/ApiGateway', 'Latency', 'ApiName', apiGatewayName, { stat: 'Average', label: 'Average Latency' }],
                        ['AWS/ApiGateway', 'IntegrationLatency', 'ApiName', apiGatewayName, { stat: 'Average', label: 'Integration Latency' }]
                    ],
                    view: 'timeSeries',
                    stacked: false,
                    region,
                    title: 'API Gateway Latency (ms)',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'metric',
                title: 'Error Breakdown',
                width: 12,
                height: 6,
                x: 0,
                y: 36,
                properties: {
                    metrics: [
                        [namespace, 'Error.VALIDATION_ERROR', { stat: 'Sum', label: 'Validation Errors' }],
                        [namespace, 'Error.PROCESSING_ERROR', { stat: 'Sum', label: 'Processing Errors' }],
                        [namespace, 'Error.SERVICE_ERROR', { stat: 'Sum', label: 'Service Errors' }],
                        [namespace, 'Error.TIMEOUT_ERROR', { stat: 'Sum', label: 'Timeout Errors' }]
                    ],
                    view: 'timeSeries',
                    stacked: true,
                    region,
                    title: 'Error Breakdown by Type',
                    period: 300,
                    yAxis: {
                        left: {
                            min: 0
                        }
                    },
                },
            },
            {
                type: 'log',
                title: 'Recent Errors',
                width: 12,
                height: 6,
                x: 12,
                y: 36,
                properties: {
                    query: `SOURCE '/aws/lambda/${functionName}'\n| fields @timestamp, @message\n| filter @message like /ERROR/\n| sort @timestamp desc\n| limit 20`,
                    region,
                    title: 'Recent Errors',
                    view: 'table',
                },
            },
        ],
    };
}
function createAlarmConfigs(environment, functionName) {
    const namespace = 'TTS/API';
    return [
        {
            name: `TTS-API-HighErrorRate-${environment}`,
            description: 'High error rate detected in TTS API',
            metricName: 'ErrorCount',
            namespace,
            statistic: 'Sum',
            threshold: 10,
            comparisonOperator: 'GreaterThanThreshold',
            evaluationPeriods: 2,
            period: 300,
        },
        {
            name: `TTS-API-HighLatency-${environment}`,
            description: 'High latency detected in TTS API',
            metricName: 'RequestDuration',
            namespace,
            statistic: 'Average',
            threshold: 5000,
            comparisonOperator: 'GreaterThanThreshold',
            evaluationPeriods: 3,
            period: 300,
        },
        {
            name: `TTS-API-LowCacheHitRate-${environment}`,
            description: 'Low cache hit rate detected',
            metricName: 'CacheHit',
            namespace,
            statistic: 'Average',
            threshold: 0.5,
            comparisonOperator: 'LessThanThreshold',
            evaluationPeriods: 5,
            period: 300,
        },
        {
            name: `TTS-API-ServiceUnhealthy-${environment}`,
            description: 'Service health check failing',
            metricName: 'ServiceHealth',
            namespace,
            statistic: 'Average',
            threshold: 0.5,
            comparisonOperator: 'LessThanThreshold',
            evaluationPeriods: 2,
            period: 300,
        },
        {
            name: `TTS-API-LambdaErrors-${environment}`,
            description: 'Lambda function errors detected',
            metricName: 'Errors',
            namespace: 'AWS/Lambda',
            statistic: 'Sum',
            threshold: 5,
            comparisonOperator: 'GreaterThanThreshold',
            evaluationPeriods: 2,
            period: 300,
            dimensions: {
                FunctionName: functionName,
            },
        },
        {
            name: `TTS-API-LambdaThrottles-${environment}`,
            description: 'Lambda function throttling detected',
            metricName: 'Throttles',
            namespace: 'AWS/Lambda',
            statistic: 'Sum',
            threshold: 1,
            comparisonOperator: 'GreaterThanThreshold',
            evaluationPeriods: 1,
            period: 300,
            dimensions: {
                FunctionName: functionName,
            },
        },
    ];
}
//# sourceMappingURL=dashboard-config.js.map