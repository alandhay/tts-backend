import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { TTSApiStack } from '../lib/tts-api-stack';
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import test = require('node:test');
import { beforeEach } from 'node:test';
import { describe } from 'node:test';

describe('TTSApiStack', () => {
  let app: cdk.App;
  let stack: TTSApiStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new TTSApiStack(app, 'TestTTSApiStack', {
      environment: 'test'
    });
    template = Template.fromStack(stack);
  });

  test('creates Lambda function', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Runtime: 'nodejs18.x',
      Handler: 'index.handler',
      Timeout: 30,
      MemorySize: 1024,
    });
  });

  test('creates API Gateway', () => {
    template.hasResourceProperties('AWS::ApiGateway::RestApi', {
      Name: 'TTS API - test',
      Description: 'Text-to-Speech API Service',
    });
  });

  test('creates S3 bucket', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
  });

  test('creates CloudFront distribution', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        Comment: 'TTS Audio CDN - test',
        PriceClass: 'PriceClass_100',
      },
    });
  });

  test('creates ElastiCache cluster', () => {
    template.hasResourceProperties('AWS::ElastiCache::CacheCluster', {
      CacheNodeType: 'cache.t3.micro',
      Engine: 'redis',
      NumCacheNodes: 1,
      Port: 6379,
    });
  });

  test('creates VPC with correct configuration', () => {
    template.hasResourceProperties('AWS::EC2::VPC', {
      CidrBlock: '10.0.0.0/16',
    });

    // Check for public and private subnets
    template.resourceCountIs('AWS::EC2::Subnet', 4); // 2 public + 2 private
    template.resourceCountIs('AWS::EC2::NatGateway', 1);
  });

  test('creates IAM role with correct policies', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'lambda.amazonaws.com',
            },
          },
        ],
      },
    });

    // Check for Polly permissions
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: [
          {
            Effect: 'Allow',
            Action: ['polly:SynthesizeSpeech', 'polly:DescribeVoices'],
            Resource: '*',
          },
        ],
      },
    });
  });

  test('creates API Gateway usage plan and API key', () => {
    template.hasResourceProperties('AWS::ApiGateway::UsagePlan', {
      UsagePlanName: 'TTS API Usage Plan - test',
      Throttle: {
        RateLimit: 100,
        BurstLimit: 200,
      },
      Quota: {
        Limit: 10000,
        Period: 'MONTH',
      },
    });

    template.hasResourceProperties('AWS::ApiGateway::ApiKey', {
      Name: 'TTS-API-Key-test',
      Description: 'API Key for TTS Service - test',
    });
  });

  test('creates security groups with correct rules', () => {
    // Lambda security group
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      GroupDescription: 'Security group for TTS API Lambda',
    });

    // Cache security group
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      GroupDescription: 'Security group for TTS API ElastiCache',
    });
  });

  test('creates CloudWatch log group', () => {
    template.hasResourceProperties('AWS::Logs::LogGroup', {
      RetentionInDays: 7,
    });
  });

  test('outputs important values', () => {
    template.hasOutput('ApiEndpoint', {});
    template.hasOutput('ApiKeyId', {});
    template.hasOutput('AudioBucketName', {});
    template.hasOutput('CloudFrontDomain', {});
    template.hasOutput('RedisEndpoint', {});
  });

  test('has correct resource count', () => {
    // Verify we have the expected number of key resources
    template.resourceCountIs('AWS::Lambda::Function', 1);
    template.resourceCountIs('AWS::ApiGateway::RestApi', 1);
    template.resourceCountIs('AWS::S3::Bucket', 1);
    template.resourceCountIs('AWS::CloudFront::Distribution', 1);
    template.resourceCountIs('AWS::ElastiCache::CacheCluster', 1);
    template.resourceCountIs('AWS::EC2::VPC', 1);
  });
});