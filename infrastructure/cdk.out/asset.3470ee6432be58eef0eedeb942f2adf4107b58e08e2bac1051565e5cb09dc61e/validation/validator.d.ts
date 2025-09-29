import { TTSRequest } from '../types';
export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}
export interface ValidationError {
    field: string;
    message: string;
    value?: any;
    allowedValues?: any[];
}
export declare function validateTTSRequest(request: any): ValidationResult;
export declare function validateVoiceParameters(voice: any): ValidationResult;
export declare function validateOutputParameters(output: any): ValidationResult;
export declare function isTTSRequest(request: any): request is TTSRequest;
export declare function sanitizeText(text: string): string;
export declare function validateTextContent(text: string): ValidationResult;
//# sourceMappingURL=validator.d.ts.map