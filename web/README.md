# TTS API Test Interface

A modern, responsive web interface for testing the Text-to-Speech API service. This interface provides a user-friendly way to test all API features without needing command-line tools.

## Features

### 🎯 **Complete API Testing**
- Test all TTS API endpoints (`/synthesize`, `/health`, `/metrics`)
- Real-time connection testing
- Full request/response inspection

### 🎨 **Modern UI/UX**
- Clean, responsive design that works on all devices
- Dark/light theme support
- Real-time form validation
- Loading states and progress indicators

### 🔧 **Configuration Management**
- Save API endpoint and key in browser storage
- Toggle API key visibility
- Connection status indicator
- Environment switching support

### 🎵 **Audio Features**
- Built-in audio player for generated speech
- Direct download links for audio files
- Support for all audio formats (MP3, WAV, OGG)
- Audio quality selection

### 📊 **Advanced Options**
- Complete voice parameter control:
  - Voice type (Neural/Standard)
  - Gender selection
  - Quality settings
  - Tone and emotion control
- Output format configuration
- Delivery method selection

### 🔍 **Developer Tools**
- Formatted JSON response viewer
- Raw JSON response
- Auto-generated cURL commands
- Copy-to-clipboard functionality
- Request/response timing
- Rate limiting information display

## Usage

### 1. **Setup**
1. Open `index.html` in your web browser
2. Enter your API Gateway endpoint URL
3. Enter your API key
4. Click "Test Connection" to verify setup

### 2. **Generate Speech**
1. Enter text to convert (up to 3000 characters)
2. Configure voice and output settings
3. Click "Generate Speech"
4. Listen to the result and download if needed

### 3. **Monitor API**
- View real-time connection status
- Check processing times and cache hits
- Monitor rate limiting information
- Inspect full API responses

## Configuration

### API Endpoint Format
```
https://your-api-id.execute-api.region.amazonaws.com/stage
```

### API Key
Use the API key provided after deployment:
```bash
aws apigateway get-api-key --api-key YOUR_KEY_ID --include-value --query 'value' --output text
```

## File Structure

```
web/
├── index.html          # Main HTML interface
├── styles.css          # Modern CSS styling
├── script.js           # JavaScript functionality
└── README.md          # This documentation
```

## Browser Compatibility

- ✅ Chrome 80+
- ✅ Firefox 75+
- ✅ Safari 13+
- ✅ Edge 80+

## Features in Detail

### Voice Configuration
- **Type**: Neural (high quality) or Standard
- **Gender**: Male, Female, or Neutral
- **Quality**: Low, Medium, or High
- **Tone**: Formal, Casual, Friendly, or Professional
- **Emotion**: Neutral, Happy, Sad, Excited, or Calm

### Output Options
- **Format**: MP3, WAV, or OGG
- **Delivery**: Download link or Stream
- **Quality**: 8kHz, 16kHz, 22kHz, or 44kHz

### Response Information
- Audio duration
- Processing time
- Cache hit status
- Request ID for tracking
- Rate limiting headers

## Development

### Local Testing
Simply open `index.html` in a web browser. No build process required.

### Customization
- Modify `styles.css` for visual changes
- Update `script.js` for functionality changes
- Edit `index.html` for structure changes

### Adding Features
The modular JavaScript structure makes it easy to add:
- New voice options
- Additional API endpoints
- Custom audio processing
- Enhanced error handling

## Security Notes

- API keys are stored in browser localStorage
- All API communication uses HTTPS
- No sensitive data is logged to console
- API keys can be hidden/shown as needed

## Troubleshooting

### Common Issues

1. **Connection Failed**
   - Verify API endpoint URL format
   - Check API key validity
   - Ensure CORS is properly configured

2. **Audio Not Playing**
   - Check browser audio permissions
   - Verify audio format support
   - Try different output formats

3. **Rate Limiting**
   - Check rate limit headers in response
   - Wait for rate limit reset
   - Consider upgrading API plan

### Debug Information
- Open browser developer tools (F12)
- Check Console tab for error messages
- Check Network tab for API requests
- Verify response headers and status codes

## Integration

This interface can be:
- Hosted on any web server
- Embedded in existing applications
- Customized for specific use cases
- Extended with additional features

## Support

For issues with the web interface:
1. Check browser console for errors
2. Verify API endpoint and key configuration
3. Test API directly with cURL to isolate issues
4. Check network connectivity and CORS settings