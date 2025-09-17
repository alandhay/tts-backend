#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { TTSApiStack } from '../lib/tts-api-stack';

const app = new cdk.App();

// Get environment configuration
const environment = app.node.tryGetContext('environment') || 'dev';
const account = app.node.tryGetContext('account') || process.env.CDK_DEFAULT_ACCOUNT;
const region = app.node.tryGetContext('region') || process.env.CDK_DEFAULT_REGION || 'us-east-1';

new TTSApiStack(app, `TTSApiStack-${environment}`, {
  env: {
    account,
    region,
  },
  environment,
  tags: {
    Environment: environment,
    Project: 'TTS-API-Service',
    ManagedBy: 'CDK',
  },
});