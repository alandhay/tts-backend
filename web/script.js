// TTS API Test Interface JavaScript

class TTSTestInterface {
    constructor() {
        this.apiEndpoint = '';
        this.apiKey = '';
        this.lastResponse = null;
        this.lastRequest = null;
        
        this.initializeElements();
        this.bindEvents();
        this.loadSavedConfig();
    }

    initializeElements() {
        // Configuration elements
        this.apiEndpointInput = document.getElementById('api-endpoint');
        this.apiKeyInput = document.getElementById('api-key');
        this.toggleKeyBtn = document.getElementById('toggle-key-visibility');
        this.testConnectionBtn = document.getElementById('test-connection');
        this.connectionStatus = document.getElementById('connection-status');
        this.connectionText = document.getElementById('connection-text');

        // Form elements
        this.textInput = document.getElementById('text-input');
        this.charCount = document.getElementById('char-count');
        this.voiceType = document.getElementById('voice-type');
        this.voiceGender = document.getElementById('voice-gender');
        this.voiceQuality = document.getElementById('voice-quality');
        this.voiceTone = document.getElementById('voice-tone');
        this.voiceEmotion = document.getElementById('voice-emotion');
        this.outputFormat = document.getElementById('output-format');
        this.outputDelivery = document.getElementById('output-delivery');
        this.outputQuality = document.getElementById('output-quality');

        // Action buttons
        this.generateBtn = document.getElementById('generate-speech');
        this.clearBtn = document.getElementById('clear-form');

        // Result elements
        this.loadingIndicator = document.getElementById('loading-indicator');
        this.errorDisplay = document.getElementById('error-display');
        this.errorText = document.getElementById('error-text');
        this.successDisplay = document.getElementById('success-display');
        this.audioDuration = document.getElementById('audio-duration');
        this.processingTime = document.getElementById('processing-time');
        this.cacheHit = document.getElementById('cache-hit');
        this.requestId = document.getElementById('request-id');
        this.audioElement = document.getElementById('audio-element');
        this.downloadLink = document.getElementById('download-link');

        // Response elements
        this.tabBtns = document.querySelectorAll('.tab-btn');
        this.tabContents = document.querySelectorAll('.tab-content');
        this.formattedJson = document.getElementById('formatted-json');
        this.rawJson = document.getElementById('raw-json');
        this.curlText = document.getElementById('curl-text');
        this.copyBtn = document.getElementById('copy-response');
    }

    bindEvents() {
        // Configuration events
        this.apiEndpointInput.addEventListener('input', () => this.saveConfig());
        this.apiKeyInput.addEventListener('input', () => this.saveConfig());
        this.toggleKeyBtn.addEventListener('click', () => this.toggleKeyVisibility());
        this.testConnectionBtn.addEventListener('click', () => this.testConnection());

        // Form events
        this.textInput.addEventListener('input', () => this.updateCharCount());
        this.generateBtn.addEventListener('click', () => this.generateSpeech());
        this.clearBtn.addEventListener('click', () => this.clearForm());

        // Tab events
        this.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // Copy button
        this.copyBtn.addEventListener('click', () => this.copyResponse());

        // Form validation
        [this.apiEndpointInput, this.apiKeyInput, this.textInput].forEach(input => {
            input.addEventListener('input', () => this.validateForm());
        });
    }

    loadSavedConfig() {
        const savedEndpoint = localStorage.getItem('tts-api-endpoint');
        const savedKey = localStorage.getItem('tts-api-key');
        
        if (savedEndpoint) {
            this.apiEndpointInput.value = savedEndpoint;
            this.apiEndpoint = savedEndpoint;
        }
        
        if (savedKey) {
            this.apiKeyInput.value = savedKey;
            this.apiKey = savedKey;
        }

        this.validateForm();
    }

    saveConfig() {
        this.apiEndpoint = this.apiEndpointInput.value.trim();
        this.apiKey = this.apiKeyInput.value.trim();
        
        localStorage.setItem('tts-api-endpoint', this.apiEndpoint);
        localStorage.setItem('tts-api-key', this.apiKey);
        
        this.validateForm();
    }

    toggleKeyVisibility() {
        const isPassword = this.apiKeyInput.type === 'password';
        this.apiKeyInput.type = isPassword ? 'text' : 'password';
        this.toggleKeyBtn.innerHTML = isPassword ? 
            '<i class="fas fa-eye-slash"></i>' : 
            '<i class="fas fa-eye"></i>';
    }

    updateCharCount() {
        const count = this.textInput.value.length;
        this.charCount.textContent = count;
        
        if (count > 2500) {
            this.charCount.style.color = 'var(--error-color)';
        } else if (count > 2000) {
            this.charCount.style.color = 'var(--warning-color)';
        } else {
            this.charCount.style.color = 'var(--text-muted)';
        }
    }

    validateForm() {
        const hasEndpoint = this.apiEndpoint.length > 0;
        const hasKey = this.apiKey.length > 0;
        const hasText = this.textInput.value.trim().length > 0;
        
        this.generateBtn.disabled = !(hasEndpoint && hasKey && hasText);
        this.testConnectionBtn.disabled = !(hasEndpoint && hasKey);
    }

    async testConnection() {
        this.setConnectionStatus('testing', 'Testing...');
        this.testConnectionBtn.disabled = true;
        this.testConnectionBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Testing...';

        try {
            const response = await fetch(`${this.apiEndpoint.replace(/\/$/, '')}/health`, {
                method: 'GET',
                headers: {
                    'X-API-Key': this.apiKey,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.setConnectionStatus('online', 'Connected');
                this.showSuccess('Connection successful! API is responding.');
            } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            this.setConnectionStatus('offline', 'Connection Failed');
            this.showError(`Connection failed: ${error.message}`);
        } finally {
            this.testConnectionBtn.disabled = false;
            this.testConnectionBtn.innerHTML = '<i class="fas fa-plug"></i> Test Connection';
        }
    }

    setConnectionStatus(status, text) {
        this.connectionStatus.className = `status-dot ${status}`;
        this.connectionText.textContent = text;
    }

    async generateSpeech() {
        if (!this.validateRequest()) return;

        this.showLoading();
        this.generateBtn.disabled = true;
        this.generateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';

        const requestData = this.buildRequest();
        this.lastRequest = requestData;

        try {
            const startTime = Date.now();
            const response = await fetch(`${this.apiEndpoint.replace(/\/$/, '')}/synthesize`, {
                method: 'POST',
                headers: {
                    'X-API-Key': this.apiKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });

            const responseTime = Date.now() - startTime;
            const data = await response.json();
            this.lastResponse = data;

            if (response.ok && data.success) {
                await this.handleSuccess(data, responseTime);
            } else {
                throw new Error(data.error?.message || `HTTP ${response.status}: ${response.statusText}`);
            }
        } catch (error) {
            this.handleError(error);
        } finally {
            this.generateBtn.disabled = false;
            this.generateBtn.innerHTML = '<i class="fas fa-play"></i> Generate Speech';
            this.updateResponseDisplay();
        }
    }

    validateRequest() {
        const text = this.textInput.value.trim();
        
        if (!text) {
            this.showError('Please enter some text to convert.');
            return false;
        }
        
        if (text.length > 3000) {
            this.showError('Text is too long. Maximum 3000 characters allowed.');
            return false;
        }
        
        if (!this.apiEndpoint) {
            this.showError('Please configure the API endpoint.');
            return false;
        }
        
        if (!this.apiKey) {
            this.showError('Please configure the API key.');
            return false;
        }
        
        return true;
    }

    buildRequest() {
        return {
            text: this.textInput.value.trim(),
            voice: {
                type: this.voiceType.value,
                gender: this.voiceGender.value,
                quality: this.voiceQuality.value,
                tone: this.voiceTone.value,
                emotion: this.voiceEmotion.value
            },
            output: {
                format: this.outputFormat.value,
                delivery: this.outputDelivery.value,
                quality: this.outputQuality.value
            }
        };
    }

    async handleSuccess(data, responseTime) {
        this.hideLoading();
        this.hideError();
        
        // Update result info
        this.audioDuration.textContent = data.duration ? `${data.duration.toFixed(1)}s` : 'N/A';
        this.processingTime.textContent = `${responseTime}ms`;
        this.cacheHit.textContent = data.cache_hit ? 'Yes' : 'No';
        this.requestId.textContent = data.request_id || 'N/A';

        // Handle audio
        if (data.audio_url) {
            this.audioElement.src = data.audio_url;
            this.downloadLink.href = data.audio_url;
            this.downloadLink.download = `tts-audio-${Date.now()}.${this.outputFormat.value}`;
        } else if (data.stream_url) {
            this.audioElement.src = data.stream_url;
            this.downloadLink.href = data.stream_url;
            this.downloadLink.download = `tts-audio-${Date.now()}.${this.outputFormat.value}`;
        }

        this.showSuccess();
    }

    handleError(error) {
        this.hideLoading();
        this.hideSuccess();
        this.showError(error.message);
    }

    showLoading() {
        this.loadingIndicator.classList.remove('hidden');
        this.hideError();
        this.hideSuccess();
    }

    hideLoading() {
        this.loadingIndicator.classList.add('hidden');
    }

    showError(message) {
        this.errorText.textContent = message;
        this.errorDisplay.classList.remove('hidden');
    }

    hideError() {
        this.errorDisplay.classList.add('hidden');
    }

    showSuccess(message) {
        if (message) {
            // Show temporary success message
            const tempSuccess = document.createElement('div');
            tempSuccess.className = 'success-message';
            tempSuccess.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
            tempSuccess.style.marginBottom = '1rem';
            
            const resultsPanel = document.querySelector('.results-panel');
            resultsPanel.insertBefore(tempSuccess, resultsPanel.firstChild);
            
            setTimeout(() => tempSuccess.remove(), 3000);
        } else {
            this.successDisplay.classList.remove('hidden');
        }
    }

    hideSuccess() {
        this.successDisplay.classList.add('hidden');
    }

    clearForm() {
        this.textInput.value = '';
        this.updateCharCount();
        this.hideError();
        this.hideSuccess();
        this.hideLoading();
        
        // Reset to default values
        this.voiceType.value = 'neural';
        this.voiceGender.value = 'female';
        this.voiceQuality.value = 'high';
        this.voiceTone.value = 'friendly';
        this.voiceEmotion.value = 'neutral';
        this.outputFormat.value = 'mp3';
        this.outputDelivery.value = 'link';
        this.outputQuality.value = '22kHz';
        
        this.validateForm();
    }

    switchTab(tabName) {
        // Update tab buttons
        this.tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab content
        this.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}-response` || content.id === `curl-command`);
        });

        // Update copy button text
        this.copyBtn.innerHTML = `<i class="fas fa-copy"></i> Copy ${tabName === 'curl' ? 'cURL' : 'JSON'}`;
    }

    updateResponseDisplay() {
        if (!this.lastResponse) return;

        // Formatted JSON
        this.formattedJson.textContent = JSON.stringify(this.lastResponse, null, 2);

        // Raw JSON
        this.rawJson.textContent = JSON.stringify(this.lastResponse);

        // cURL command
        if (this.lastRequest) {
            const curlCommand = this.generateCurlCommand();
            this.curlText.textContent = curlCommand;
        }
    }

    generateCurlCommand() {
        const headers = [
            `-H "Content-Type: application/json"`,
            `-H "X-API-Key: ${this.apiKey}"`
        ];

        const data = JSON.stringify(this.lastRequest, null, 2);
        
        return `curl -X POST "${this.apiEndpoint.replace(/\/$/, '')}/synthesize" \\
${headers.join(' \\\n')} \\
-d '${data}'`;
    }

    copyResponse() {
        const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
        let textToCopy = '';

        switch (activeTab) {
            case 'formatted':
                textToCopy = this.formattedJson.textContent;
                break;
            case 'raw':
                textToCopy = this.rawJson.textContent;
                break;
            case 'curl':
                textToCopy = this.curlText.textContent;
                break;
        }

        navigator.clipboard.writeText(textToCopy).then(() => {
            const originalText = this.copyBtn.innerHTML;
            this.copyBtn.innerHTML = '<i class="fas fa-check"></i> Copied!';
            this.copyBtn.style.backgroundColor = 'var(--success-color)';
            
            setTimeout(() => {
                this.copyBtn.innerHTML = originalText;
                this.copyBtn.style.backgroundColor = '';
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            this.showError('Failed to copy to clipboard');
        });
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new TTSTestInterface();
});

// Add some sample text suggestions
const sampleTexts = [
    "Hello, this is a test of the text-to-speech API service. How does it sound?",
    "The quick brown fox jumps over the lazy dog. This sentence contains every letter of the alphabet.",
    "Welcome to our advanced text-to-speech service. We hope you enjoy the high-quality audio generation.",
    "Testing different emotions and tones can help you find the perfect voice for your application.",
    "This API supports multiple languages, voice types, and output formats for maximum flexibility."
];

// Add sample text functionality
document.addEventListener('DOMContentLoaded', () => {
    const textInput = document.getElementById('text-input');
    
    // Add sample text button
    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn-secondary';
    sampleBtn.innerHTML = '<i class="fas fa-lightbulb"></i> Sample Text';
    sampleBtn.style.marginTop = '0.5rem';
    
    sampleBtn.addEventListener('click', () => {
        const randomText = sampleTexts[Math.floor(Math.random() * sampleTexts.length)];
        textInput.value = randomText;
        textInput.dispatchEvent(new Event('input'));
    });
    
    textInput.parentNode.appendChild(sampleBtn);
});