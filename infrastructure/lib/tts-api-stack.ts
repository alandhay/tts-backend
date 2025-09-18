import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as elasticache from 'aws-cdk-lib/aws-elasticache';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import { Construct } from 'constructs';

export interface TTSApiStackProps extends cdk.StackProps {
  environment: string;
}

export class TTSApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: TTSApiStackProps) {
    super(scope, id, props);

    const { environment } = props;

    // VPC for ElastiCache
    const vpc = new ec2.Vpc(this, 'TTSApiVPC', {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'public',
          subnetType: ec2.SubnetType.PUBLIC,
        },
        {
          cidrMask: 24,
          name: 'private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
      ],
    });

    // S3 Bucket for audio files
    const audioBucket = new s3.Bucket(this, 'TTSAudioBucket', {
      bucketName: `tts-audio-files-${environment}-${cdk.Aws.ACCOUNT_ID}`,
      removalPolicy: environment === 'prod' ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: environment !== 'prod',
      versioned: false,
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.GET],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
          maxAge: 3600,
        },
      ],
      lifecycleRules: [
        {
          id: 'DeleteOldAudioFiles',
          enabled: true,
          expiration: cdk.Duration.days(30), // Delete files after 30 days
        },
      ],
    });

    // S3 Bucket for web interface
    const webBucket = new s3.Bucket(this, 'TTSWebBucket', {
      bucketName: `tts-web-interface-${environment}-${cdk.Aws.ACCOUNT_ID}`,
      removalPolicy: environment === 'prod' ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: environment !== 'prod',
      versioned: false,
      publicReadAccess: true,
      blockPublicAccess: new s3.BlockPublicAccess({
        blockPublicAcls: false,
        blockPublicPolicy: false,
        ignorePublicAcls: false,
        restrictPublicBuckets: false,
      }),
      websiteIndexDocument: 'index.html',
      websiteErrorDocument: 'index.html',
      cors: [
        {
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.HEAD],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
          maxAge: 3600,
        },
      ],
    });

    // CloudFront Origin Access Identity
    const originAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'TTSAudioOAI', {
      comment: `OAI for TTS Audio Bucket - ${environment}`,
    });

    // Grant CloudFront access to S3 bucket
    audioBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        actions: ['s3:GetObject'],
        resources: [audioBucket.arnForObjects('*')],
        principals: [originAccessIdentity.grantPrincipal],
      })
    );

    // CloudFront Distribution for both audio and web interface
    const distribution = new cloudfront.Distribution(this, 'TTSDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(webBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED, // Disable caching for web interface
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
      },
      additionalBehaviors: {
        '/audio/*': {
          origin: new origins.S3Origin(audioBucket, {
            originAccessIdentity,
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
          cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        },
      },
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // Use only North America and Europe
      comment: `TTS Service CDN - ${environment}`,
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(0),
        },
      ],
    });

    // ElastiCache Subnet Group
    const cacheSubnetGroup = new elasticache.CfnSubnetGroup(this, 'TTSCacheSubnetGroup', {
      description: 'Subnet group for TTS API cache',
      subnetIds: vpc.privateSubnets.map((subnet: ec2.ISubnet) => subnet.subnetId),
    });

    // Security Group for ElastiCache
    const cacheSecurityGroup = new ec2.SecurityGroup(this, 'TTSCacheSecurityGroup', {
      vpc,
      description: 'Security group for TTS API ElastiCache',
      allowAllOutbound: false,
    });

    // ElastiCache Redis Cluster
    const redisCluster = new elasticache.CfnCacheCluster(this, 'TTSRedisCluster', {
      cacheNodeType: 'cache.t3.micro',
      engine: 'redis',
      numCacheNodes: 1,
      cacheSubnetGroupName: cacheSubnetGroup.ref,
      vpcSecurityGroupIds: [cacheSecurityGroup.securityGroupId],
      port: 6379,
    });

    // Lambda execution role
    const lambdaRole = new iam.Role(this, 'TTSLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
      inlinePolicies: {
        TTSServicePolicy: new iam.PolicyDocument({
          statements: [
            // Polly permissions
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'polly:SynthesizeSpeech',
                'polly:DescribeVoices',
              ],
              resources: ['*'],
            }),
            // S3 permissions
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                's3:PutObject',
                's3:GetObject',
                's3:DeleteObject',
              ],
              resources: [audioBucket.arnForObjects('*')],
            }),
            // CloudWatch Logs
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'logs:CreateLogGroup',
                'logs:CreateLogStream',
                'logs:PutLogEvents',
              ],
              resources: ['*'],
            }),
            // CloudWatch Metrics
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'cloudwatch:PutMetricData',
                'cloudwatch:GetMetricStatistics',
                'cloudwatch:ListMetrics',
              ],
              resources: ['*'],
            }),
            // X-Ray tracing
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'xray:PutTraceSegments',
                'xray:PutTelemetryRecords',
              ],
              resources: ['*'],
            }),
          ],
        }),
      },
    });

    // Security Group for Lambda
    const lambdaSecurityGroup = new ec2.SecurityGroup(this, 'TTSLambdaSecurityGroup', {
      vpc,
      description: 'Security group for TTS API Lambda',
      allowAllOutbound: true,
    });

    // Allow Lambda to connect to Redis
    cacheSecurityGroup.addIngressRule(
      lambdaSecurityGroup,
      ec2.Port.tcp(6379),
      'Allow Lambda to connect to Redis'
    );

    // Lambda function
    const ttsLambda = new lambda.Function(this, 'TTSLambdaFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'handlers/real-tts-handler.handler',
      code: lambda.Code.fromAsset('../dist'), // Use compiled TypeScript code
      role: lambdaRole,
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSecurityGroup],
      timeout: cdk.Duration.seconds(30),
      memorySize: 1024,
      environment: {
        AUDIO_BUCKET_NAME: audioBucket.bucketName,
        CLOUDFRONT_DOMAIN: distribution.distributionDomainName,
        REDIS_ENDPOINT: redisCluster.attrRedisEndpointAddress,
        REDIS_PORT: redisCluster.attrRedisEndpointPort,
        ENVIRONMENT: environment,
        SERVICE_NAME: 'tts-api-service',
        SERVICE_VERSION: '1.0.0',
        ENABLE_CLOUDWATCH_METRICS: 'true',
        ENABLE_CLOUDWATCH_LOGS: 'true',
        ENABLE_XRAY_TRACING: 'true',
        CLOUDWATCH_NAMESPACE: 'TTS/API',
      },
      tracing: lambda.Tracing.ACTIVE,
      logRetention: logs.RetentionDays.ONE_WEEK,
    });

    // API Gateway
    const api = new apigateway.RestApi(this, 'TTSApi', {
      restApiName: `TTS API - ${environment}`,
      description: 'Text-to-Speech API Service',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
      apiKeySourceType: apigateway.ApiKeySourceType.HEADER,
      endpointConfiguration: {
        types: [apigateway.EndpointType.REGIONAL],
      },
    });

    // API Gateway Lambda Integration
    const lambdaIntegration = new apigateway.LambdaIntegration(ttsLambda, {
      requestTemplates: { 'application/json': '{ "statusCode": "200" }' },
    });

    // API Gateway Resources and Methods
    const synthesizeResource = api.root.addResource('synthesize', {
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: ['POST', 'OPTIONS'],
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });
    synthesizeResource.addMethod('POST', lambdaIntegration, {
      apiKeyRequired: false, // Temporarily disable for CORS testing
      // Temporarily disable request validation for testing
      // requestValidator: new apigateway.RequestValidator(this, 'TTSRequestValidator', {
      //   restApi: api,
      //   requestValidatorName: 'TTS Request Validator',
      //   validateRequestBody: true,
      //   validateRequestParameters: true,
      // }),
      // Temporarily disable request models for testing
      // requestModels: {
      //   'application/json': new apigateway.Model(this, 'TTSRequestModel', {
      //     restApi: api,
      //     contentType: 'application/json',
      //     modelName: 'TTSRequest',
      //     schema: {
      //       schema: apigateway.JsonSchemaVersion.DRAFT4,
      //       title: 'TTS Request',
      //       type: apigateway.JsonSchemaType.OBJECT,
      //       required: ['text'],
      //       properties: {
      //         text: {
      //           type: apigateway.JsonSchemaType.STRING,
      //           minLength: 1,
      //           maxLength: 3000,
      //         },
      //         voice: {
      //           type: apigateway.JsonSchemaType.OBJECT,
      //           properties: {
      //             type: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['neural', 'standard'],
      //             },
      //             gender: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['male', 'female', 'neutral'],
      //             },
      //             quality: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['low', 'medium', 'high'],
      //             },
      //             tone: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['formal', 'casual', 'friendly', 'professional'],
      //             },
      //             emotion: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['neutral', 'happy', 'sad', 'excited', 'calm'],
      //             },
      //           },
      //         },
      //         output: {
      //           type: apigateway.JsonSchemaType.OBJECT,
      //           properties: {
      //             format: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['mp3', 'wav', 'ogg'],
      //             },
      //             delivery: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['link', 'stream'],
      //             },
      //             quality: {
      //               type: apigateway.JsonSchemaType.STRING,
      //               enum: ['8kHz', '16kHz', '22kHz', '44kHz'],
      //             },
      //           },
      //         },
      //       },
      //     },
      //   }),
      // },
    });

    // Health check endpoints
    const healthResource = api.root.addResource('health', {
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: ['GET', 'OPTIONS'],
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });
    healthResource.addMethod('GET', lambdaIntegration);

    const detailedHealthResource = healthResource.addResource('detailed', {
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: ['GET', 'OPTIONS'],
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });
    detailedHealthResource.addMethod('GET', lambdaIntegration);

    // Metrics endpoint
    const metricsResource = api.root.addResource('metrics', {
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: ['GET', 'OPTIONS'],
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });
    metricsResource.addMethod('GET', lambdaIntegration);

    // Usage Plan and API Key
    const usagePlan = new apigateway.UsagePlan(this, 'TTSUsagePlan', {
      name: `TTS API Usage Plan - ${environment}`,
      description: 'Usage plan for TTS API',
      throttle: {
        rateLimit: environment === 'prod' ? 1000 : 100,
        burstLimit: environment === 'prod' ? 2000 : 200,
      },
      quota: {
        limit: environment === 'prod' ? 100000 : 10000,
        period: apigateway.Period.MONTH,
      },
    });

    usagePlan.addApiStage({
      stage: api.deploymentStage,
    });

    const apiKey = new apigateway.ApiKey(this, 'TTSApiKey', {
      apiKeyName: `TTS-API-Key-${environment}`,
      description: `API Key for TTS Service - ${environment}`,
    });

    usagePlan.addApiKey(apiKey);

    // CloudWatch Dashboard
    const dashboard = new cloudwatch.Dashboard(this, 'TTSApiDashboard', {
      dashboardName: `TTS-API-Dashboard-${environment}`,
      widgets: [
        [
          // Overview row
          new cloudwatch.SingleValueWidget({
            title: 'Total Requests (24h)',
            metrics: [
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestCount',
                statistic: 'Sum',
                period: cdk.Duration.hours(24),
              }),
            ],
            width: 6,
            height: 6,
          }),
          new cloudwatch.SingleValueWidget({
            title: 'Error Rate (%)',
            metrics: [
              new cloudwatch.MathExpression({
                expression: '(errors/requests)*100',
                usingMetrics: {
                  errors: new cloudwatch.Metric({
                    namespace: 'TTS/API',
                    metricName: 'ErrorCount',
                    statistic: 'Sum',
                  }),
                  requests: new cloudwatch.Metric({
                    namespace: 'TTS/API',
                    metricName: 'RequestCount',
                    statistic: 'Sum',
                  }),
                },
              }),
            ],
            width: 6,
            height: 6,
          }),
          new cloudwatch.SingleValueWidget({
            title: 'Avg Latency (ms)',
            metrics: [
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestDuration',
                statistic: 'Average',
              }),
            ],
            width: 6,
            height: 6,
          }),
          new cloudwatch.SingleValueWidget({
            title: 'Cache Hit Rate (%)',
            metrics: [
              new cloudwatch.MathExpression({
                expression: '(hits/(hits+misses))*100',
                usingMetrics: {
                  hits: new cloudwatch.Metric({
                    namespace: 'TTS/API',
                    metricName: 'CacheHit',
                    statistic: 'Sum',
                  }),
                  misses: new cloudwatch.Metric({
                    namespace: 'TTS/API',
                    metricName: 'CacheMiss',
                    statistic: 'Sum',
                  }),
                },
              }),
            ],
            width: 6,
            height: 6,
          }),
        ],
        [
          // Request metrics row
          new cloudwatch.GraphWidget({
            title: 'Request Volume',
            left: [
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestCount',
                statistic: 'Sum',
                label: 'Total Requests',
              }),
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'ErrorCount',
                statistic: 'Sum',
                label: 'Errors',
              }),
            ],
            width: 12,
            height: 6,
          }),
          new cloudwatch.GraphWidget({
            title: 'Response Times',
            left: [
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestDuration',
                statistic: 'Average',
                label: 'Average',
              }),
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestDuration',
                statistic: 'p95',
                label: 'P95',
              }),
              new cloudwatch.Metric({
                namespace: 'TTS/API',
                metricName: 'RequestDuration',
                statistic: 'p99',
                label: 'P99',
              }),
            ],
            width: 12,
            height: 6,
          }),
        ],
        [
          // Lambda metrics row
          new cloudwatch.GraphWidget({
            title: 'Lambda Performance',
            left: [
              new cloudwatch.Metric({
                namespace: 'AWS/Lambda',
                metricName: 'Duration',
                dimensionsMap: {
                  FunctionName: ttsLambda.functionName,
                },
                statistic: 'Average',
                label: 'Duration',
              }),
              new cloudwatch.Metric({
                namespace: 'AWS/Lambda',
                metricName: 'Errors',
                dimensionsMap: {
                  FunctionName: ttsLambda.functionName,
                },
                statistic: 'Sum',
                label: 'Errors',
              }),
            ],
            width: 12,
            height: 6,
          }),
          new cloudwatch.GraphWidget({
            title: 'API Gateway Metrics',
            left: [
              new cloudwatch.Metric({
                namespace: 'AWS/ApiGateway',
                metricName: 'Count',
                dimensionsMap: {
                  ApiName: api.restApiName,
                },
                statistic: 'Sum',
                label: 'Requests',
              }),
              new cloudwatch.Metric({
                namespace: 'AWS/ApiGateway',
                metricName: '4XXError',
                dimensionsMap: {
                  ApiName: api.restApiName,
                },
                statistic: 'Sum',
                label: '4XX Errors',
              }),
              new cloudwatch.Metric({
                namespace: 'AWS/ApiGateway',
                metricName: '5XXError',
                dimensionsMap: {
                  ApiName: api.restApiName,
                },
                statistic: 'Sum',
                label: '5XX Errors',
              }),
            ],
            width: 12,
            height: 6,
          }),
        ],
      ],
    });

    // CloudWatch Alarms
    const highErrorRateAlarm = new cloudwatch.Alarm(this, 'HighErrorRateAlarm', {
      alarmName: `TTS-API-HighErrorRate-${environment}`,
      alarmDescription: 'High error rate detected in TTS API',
      metric: new cloudwatch.Metric({
        namespace: 'TTS/API',
        metricName: 'ErrorCount',
        statistic: 'Sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 10,
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
    });

    const highLatencyAlarm = new cloudwatch.Alarm(this, 'HighLatencyAlarm', {
      alarmName: `TTS-API-HighLatency-${environment}`,
      alarmDescription: 'High latency detected in TTS API',
      metric: new cloudwatch.Metric({
        namespace: 'TTS/API',
        metricName: 'RequestDuration',
        statistic: 'Average',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 5000, // 5 seconds
      evaluationPeriods: 3,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
    });

    const lambdaErrorAlarm = new cloudwatch.Alarm(this, 'LambdaErrorAlarm', {
      alarmName: `TTS-API-LambdaErrors-${environment}`,
      alarmDescription: 'Lambda function errors detected',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Errors',
        dimensionsMap: {
          FunctionName: ttsLambda.functionName,
        },
        statistic: 'Sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 5,
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
    });

    // Outputs
    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: api.url,
      description: 'TTS API Gateway endpoint URL',
    });

    new cdk.CfnOutput(this, 'ApiKeyId', {
      value: apiKey.keyId,
      description: 'API Key ID for authentication',
    });

    new cdk.CfnOutput(this, 'AudioBucketName', {
      value: audioBucket.bucketName,
      description: 'S3 bucket name for audio files',
    });

    new cdk.CfnOutput(this, 'WebBucketName', {
      value: webBucket.bucketName,
      description: 'S3 bucket name for web interface',
    });

    new cdk.CfnOutput(this, 'CloudFrontDomain', {
      value: distribution.distributionDomainName,
      description: 'CloudFront distribution domain name',
    });

    new cdk.CfnOutput(this, 'WebInterfaceUrl', {
      value: `https://${distribution.distributionDomainName}`,
      description: 'Web interface URL for testing the API',
    });

    new cdk.CfnOutput(this, 'RedisEndpoint', {
      value: redisCluster.attrRedisEndpointAddress,
      description: 'Redis cluster endpoint',
    });

    new cdk.CfnOutput(this, 'DashboardUrl', {
      value: `https://${cdk.Aws.REGION}.console.aws.amazon.com/cloudwatch/home?region=${cdk.Aws.REGION}#dashboards:name=${dashboard.dashboardName}`,
      description: 'CloudWatch Dashboard URL',
    });

    new cdk.CfnOutput(this, 'HealthCheckUrl', {
      value: `${api.url}health`,
      description: 'Health check endpoint URL',
    });

    new cdk.CfnOutput(this, 'MetricsUrl', {
      value: `${api.url}metrics`,
      description: 'Metrics endpoint URL',
    });
  }
}