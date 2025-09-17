# TTS API Service

A comprehensive Text-to-Speech API service built with AWS Lambda, featuring advanced voice synthesis, intelligent caching, and a modern web testing interface.

## 🚀 Quick Start

### 1. Deploy the Service
```bash
# Install dependencies
npm install
npm run infra:install

# Build and deploy
npm run build
npm run infra:deploy:dev
npm run web:deploy:dev
```

### 2. Get Your API Key
```bash
npm run infra:key:dev
```

### 3. Test with Web Interface
Open the web interface URL from the deployment output and start testing immediately!

## ✨ Features

### 🎯 **Advanced TTS Capabilities**
- **Multiple Voice Types**: Neural and Standard voices
- **Voice Customization**: Gender, quality, tone, and emotion control
- **Multiple Formats**: MP3, WAV, OGG output formats
- **Quality Options**: 8kHz to 44kHz audio quality
- **Delivery Methods**: Direct download links or streaming

### 🔐 **Enterprise Security**
- **API Key Authentication** with multiple plans (Basic, Premium, Enterprise)
- **Rate Limiting** with per-user and global limits
- **Security Headers** (HSTS, CSP, X-Frame-Options, etc.)
- **CORS Configuration** for web applications
- **Request Validation** and input sanitization

### ⚡ **High Performance**
- **Intelligent Caching** with Redis for faster responses
- **CloudFront CDN** for global audio delivery
- **Concurrent Processing** for high throughput
- **Auto-scaling** Lambda functions

### 📊 **Comprehensive Monitoring**
- **Real-time Metrics** with CloudWatch integration
- **X-Ray Tracing** for request tracking
- **Health Checks** with service status monitoring
- **Performance Analytics** and error tracking
- **Custom Dashboards** for operational insights

### 🌐 **Modern Web Interface**
- **User-friendly Testing Interface** - No command-line needed!
- **Real-time Audio Playback** of generated speech
- **Complete API Configuration** with all options
- **Response Inspection** with formatted JSON and cURL
- **Connection Testing** and status monitoring
- **Mobile-responsive Design** works on all devices

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Web Interface │    │   API Gateway    │    │  Lambda Function│
│   (CloudFront)  │───▶│  (Rate Limiting) │───▶│   (TTS Logic)   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                         │
                       ┌─────────────────┐              │
                       │  ElastiCache    │◀─────────────┘
                       │   (Redis)       │
                       └─────────────────┘
                                │
                       ┌─────────────────┐
                       │   AWS Polly     │
                       │ (TTS Service)   │
                       └─────────────────┘
                                │
                       ┌─────────────────┐
                       │   S3 Bucket     │
                       │ (Audio Storage) │
                       └─────────────────┘
```

## 📁 Project Structure

```
├── src/                          # Source code
│   ├── handlers/                 # Lambda handlers
│   ├── services/                 # Business logic services
│   ├── security/                 # Security middleware
│   ├── monitoring/               # Monitoring and logging
│   └── test/                     # Test suites
├── web/                          # Web testing interface
│   ├── index.html               # Main interface
│   ├── styles.css               # Modern styling
│   ├── script.js                # Interactive functionality
│   └── README.md                # Web interface docs
├── infrastructure/               # AWS CDK infrastructure
│   ├── lib/                     # CDK stack definitions
│   └── scripts/                 # Deployment scripts
└── docs/                        # Documentation
```

## 🌍 Deployment Environments

### Development
- **Cost**: ~$25-55/month
- **Rate Limits**: 100 req/sec, 10K/month
- **Resources**: Basic sizing for testing

### Staging
- **Cost**: ~$50-100/month  
- **Rate Limits**: 500 req/sec, 50K/month
- **Resources**: Production-like sizing

### Production
- **Cost**: ~$100-260/month
- **Rate Limits**: 1000 req/sec, 100K/month
- **Resources**: High availability, multi-AZ

## 🔧 Configuration

### API Plans
- **Basic**: 10/min, 100/hour, 1K/day
- **Premium**: 50/min, 1K/hour, 10K/day  
- **Enterprise**: 200/min, 5K/hour, 50K/day

### Voice Options
- **Types**: Neural (high quality), Standard
- **Genders**: Male, Female, Neutral
- **Qualities**: Low, Medium, High
- **Tones**: Formal, Casual, Friendly, Professional
- **Emotions**: Neutral, Happy, Sad, Excited, Calm

## 🧪 Testing

### Automated Testing
```bash
npm test                    # Run all tests
npm run test:unit          # Unit tests only
npm run test:integration   # Integration tests
npm run test:e2e           # End-to-end tests
npm run test:performance   # Performance tests
```

### Web Interface Testing
1. Deploy the service and web interface
2. Open the web interface URL
3. Enter your API key
4. Test all features interactively

### API Testing
```bash
npm run infra:test:dev     # Test deployed API
```

## 📚 Documentation

- **[Deployment Guide](DEPLOYMENT.md)** - Complete deployment instructions
- **[Web Interface Guide](web/README.md)** - Web testing interface documentation
- **[API Documentation](docs/API.md)** - API reference and examples
- **[Security Guide](src/security/README.md)** - Security implementation details

## 🛠️ Development

### Prerequisites
- Node.js 18+
- AWS CLI configured
- AWS CDK CLI installed

### Local Development
```bash
# Install dependencies
npm install

# Run tests
npm test

# Build project
npm run build

# Deploy to development
npm run infra:deploy:dev
npm run web:deploy:dev
```

### Adding Features
1. Implement in `src/` directory
2. Add tests in `src/test/`
3. Update web interface if needed
4. Deploy and test

## 🔒 Security

- **Authentication**: API key-based with multiple plans
- **Rate Limiting**: Multi-tier protection (user + global)
- **Security Headers**: Comprehensive header suite
- **Input Validation**: Request sanitization and validation
- **Network Security**: VPC isolation, security groups
- **Data Protection**: Encryption in transit and at rest

## 📈 Monitoring

- **CloudWatch Metrics**: Request volume, latency, errors
- **X-Ray Tracing**: Distributed request tracing
- **Health Checks**: Service availability monitoring
- **Custom Dashboards**: Operational insights
- **Alerting**: Automated issue detection

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Issues**: GitHub Issues for bug reports
- **Documentation**: Comprehensive guides in `/docs`
- **Web Interface**: Built-in testing and debugging tools
- **Monitoring**: Real-time service health and metrics

---

**Built with ❤️ for developers who need reliable, scalable text-to-speech services.**