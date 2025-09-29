"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateTTSRequest = validateTTSRequest;
exports.validateVoiceParameters = validateVoiceParameters;
exports.validateOutputParameters = validateOutputParameters;
exports.isTTSRequest = isTTSRequest;
exports.sanitizeText = sanitizeText;
exports.validateTextContent = validateTextContent;
function validateTTSRequest(request) {
    const errors = [];
    if (!request || typeof request !== 'object') {
        return {
            isValid: false,
            errors: [{ field: 'root', message: 'Request must be a valid JSON object' }],
        };
    }
    if (!request.text) {
        errors.push({ field: 'text', message: 'Text field is required' });
    }
    else if (typeof request.text !== 'string') {
        errors.push({ field: 'text', message: 'Text must be a string' });
    }
    else if (request.text.length === 0) {
        errors.push({ field: 'text', message: 'Text cannot be empty' });
    }
    else if (request.text.length > 3000) {
        errors.push({
            field: 'text',
            message: 'Text exceeds maximum length of 3000 characters',
            value: request.text.length
        });
    }
    if (!request.voice) {
        errors.push({ field: 'voice', message: 'Voice parameters are required' });
    }
    else {
        const voiceValidation = validateVoiceParameters(request.voice);
        errors.push(...voiceValidation.errors);
    }
    if (!request.output) {
        errors.push({ field: 'output', message: 'Output parameters are required' });
    }
    else {
        const outputValidation = validateOutputParameters(request.output);
        errors.push(...outputValidation.errors);
    }
    const allowedFields = ['text', 'voice', 'output'];
    const extraFields = Object.keys(request).filter(key => !allowedFields.includes(key));
    if (extraFields.length > 0) {
        errors.push({
            field: 'root',
            message: `Unexpected fields: ${extraFields.join(', ')}`,
            value: extraFields,
        });
    }
    return {
        isValid: errors.length === 0,
        errors,
    };
}
function validateVoiceParameters(voice) {
    const errors = [];
    if (!voice || typeof voice !== 'object') {
        return {
            isValid: false,
            errors: [{ field: 'voice', message: 'Voice must be an object' }],
        };
    }
    if (!voice.type) {
        errors.push({ field: 'voice.type', message: 'Voice type is required' });
    }
    else if (!['neural', 'standard'].includes(voice.type)) {
        errors.push({
            field: 'voice.type',
            message: 'Invalid voice type',
            value: voice.type,
            allowedValues: ['neural', 'standard'],
        });
    }
    if (!voice.gender) {
        errors.push({ field: 'voice.gender', message: 'Voice gender is required' });
    }
    else if (!['male', 'female', 'neutral'].includes(voice.gender)) {
        errors.push({
            field: 'voice.gender',
            message: 'Invalid voice gender',
            value: voice.gender,
            allowedValues: ['male', 'female', 'neutral'],
        });
    }
    if (!voice.quality) {
        errors.push({ field: 'voice.quality', message: 'Voice quality is required' });
    }
    else if (!['low', 'medium', 'high'].includes(voice.quality)) {
        errors.push({
            field: 'voice.quality',
            message: 'Invalid voice quality',
            value: voice.quality,
            allowedValues: ['low', 'medium', 'high'],
        });
    }
    if (!voice.tone) {
        errors.push({ field: 'voice.tone', message: 'Voice tone is required' });
    }
    else if (!['formal', 'casual', 'friendly', 'professional'].includes(voice.tone)) {
        errors.push({
            field: 'voice.tone',
            message: 'Invalid voice tone',
            value: voice.tone,
            allowedValues: ['formal', 'casual', 'friendly', 'professional'],
        });
    }
    if (!voice.emotion) {
        errors.push({ field: 'voice.emotion', message: 'Voice emotion is required' });
    }
    else if (!['neutral', 'happy', 'sad', 'excited', 'calm'].includes(voice.emotion)) {
        errors.push({
            field: 'voice.emotion',
            message: 'Invalid voice emotion',
            value: voice.emotion,
            allowedValues: ['neutral', 'happy', 'sad', 'excited', 'calm'],
        });
    }
    const allowedFields = ['type', 'gender', 'quality', 'tone', 'emotion'];
    const extraFields = Object.keys(voice).filter(key => !allowedFields.includes(key));
    if (extraFields.length > 0) {
        errors.push({
            field: 'voice',
            message: `Unexpected voice fields: ${extraFields.join(', ')}`,
            value: extraFields,
        });
    }
    return {
        isValid: errors.length === 0,
        errors,
    };
}
function validateOutputParameters(output) {
    const errors = [];
    if (!output || typeof output !== 'object') {
        return {
            isValid: false,
            errors: [{ field: 'output', message: 'Output must be an object' }],
        };
    }
    if (!output.format) {
        errors.push({ field: 'output.format', message: 'Output format is required' });
    }
    else if (!['mp3', 'wav', 'ogg'].includes(output.format)) {
        errors.push({
            field: 'output.format',
            message: 'Invalid output format',
            value: output.format,
            allowedValues: ['mp3', 'wav', 'ogg'],
        });
    }
    if (!output.delivery) {
        errors.push({ field: 'output.delivery', message: 'Output delivery method is required' });
    }
    else if (!['link', 'stream'].includes(output.delivery)) {
        errors.push({
            field: 'output.delivery',
            message: 'Invalid delivery method',
            value: output.delivery,
            allowedValues: ['link', 'stream'],
        });
    }
    if (!output.quality) {
        errors.push({ field: 'output.quality', message: 'Output quality is required' });
    }
    else if (!['8kHz', '16kHz', '22kHz', '44kHz'].includes(output.quality)) {
        errors.push({
            field: 'output.quality',
            message: 'Invalid output quality',
            value: output.quality,
            allowedValues: ['8kHz', '16kHz', '22kHz', '44kHz'],
        });
    }
    const allowedFields = ['format', 'delivery', 'quality'];
    const extraFields = Object.keys(output).filter(key => !allowedFields.includes(key));
    if (extraFields.length > 0) {
        errors.push({
            field: 'output',
            message: `Unexpected output fields: ${extraFields.join(', ')}`,
            value: extraFields,
        });
    }
    return {
        isValid: errors.length === 0,
        errors,
    };
}
function isTTSRequest(request) {
    const validation = validateTTSRequest(request);
    return validation.isValid;
}
function sanitizeText(text) {
    return text.trim().replace(/\s+/g, ' ');
}
function validateTextContent(text) {
    const errors = [];
    if (text.length === 0) {
        errors.push({ field: 'text', message: 'Text cannot be empty' });
    }
    if (text.length > 3000) {
        errors.push({
            field: 'text',
            message: 'Text exceeds maximum length of 3000 characters',
            value: text.length,
        });
    }
    const problematicChars = /[^\w\s.,!?;:'"()\-\n\r]/g;
    const matches = text.match(problematicChars);
    if (matches && matches.length > 10) {
        errors.push({
            field: 'text',
            message: 'Text contains many special characters that may affect speech synthesis',
            value: matches.slice(0, 5),
        });
    }
    return {
        isValid: errors.length === 0,
        errors,
    };
}
//# sourceMappingURL=validator.js.map