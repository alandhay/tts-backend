"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequestValidator = exports.RequestNormalizer = exports.OutputFactory = exports.VoiceFactory = exports.TTSRequestBuilder = exports.validateTTSRequest = void 0;
__exportStar(require("./types"), exports);
var validator_1 = require("./validation/validator");
Object.defineProperty(exports, "validateTTSRequest", { enumerable: true, get: function () { return validator_1.validateTTSRequest; } });
__exportStar(require("./validation/schemas"), exports);
var request_1 = require("./models/request");
Object.defineProperty(exports, "TTSRequestBuilder", { enumerable: true, get: function () { return request_1.TTSRequestBuilder; } });
Object.defineProperty(exports, "VoiceFactory", { enumerable: true, get: function () { return request_1.VoiceFactory; } });
Object.defineProperty(exports, "OutputFactory", { enumerable: true, get: function () { return request_1.OutputFactory; } });
Object.defineProperty(exports, "RequestNormalizer", { enumerable: true, get: function () { return request_1.RequestNormalizer; } });
Object.defineProperty(exports, "RequestValidator", { enumerable: true, get: function () { return request_1.RequestValidator; } });
__exportStar(require("./services/voice-mapping"), exports);
__exportStar(require("./services/ssml-generator"), exports);
__exportStar(require("./services/s3-storage"), exports);
console.log('TTS API Service initialized');
//# sourceMappingURL=index.js.map