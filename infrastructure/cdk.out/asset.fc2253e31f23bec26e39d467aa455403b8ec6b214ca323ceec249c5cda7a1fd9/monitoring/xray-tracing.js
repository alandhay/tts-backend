"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultXRayTracer = exports.XRayTracer = void 0;
exports.trace = trace;
const logger_1 = require("./logger");
class XRayTracer {
    constructor(config = {}) {
        this.activeSegments = new Map();
        this.config = {
            serviceName: config.serviceName || 'tts-api-service',
            enableTracing: config.enableTracing !== false && process.env.AWS_XRAY_TRACING_NAME !== undefined,
            sampleRate: config.sampleRate || 0.1,
            enableSubsegments: config.enableSubsegments !== false,
        };
        if (this.config.enableTracing) {
            this.initializeXRay();
        }
    }
    initializeXRay() {
        try {
            console.log('X-Ray tracing initialized for service:', this.config.serviceName);
        }
        catch (error) {
            console.warn('Failed to initialize X-Ray SDK, tracing disabled:', error);
            this.config.enableTracing = false;
        }
    }
    startSegment(name, requestId, parentId, annotations) {
        if (!this.config.enableTracing) {
            return requestId;
        }
        if (Math.random() > this.config.sampleRate && !parentId) {
            return requestId;
        }
        const segmentId = this.generateSegmentId();
        const segment = {
            id: segmentId,
            name,
            startTime: Date.now(),
            parentId,
            annotations,
            subsegments: [],
        };
        this.activeSegments.set(segmentId, segment);
        logger_1.logger.debug('X-Ray segment started', {
            segmentId,
            name,
            parentId,
            annotations,
            requestId,
        });
        return segmentId;
    }
    async endSegment(segmentId, metadata, error) {
        if (!this.config.enableTracing)
            return;
        const segment = this.activeSegments.get(segmentId);
        if (!segment) {
            logger_1.logger.warn('Attempted to end non-existent segment', { segmentId });
            return;
        }
        segment.endTime = Date.now();
        segment.metadata = metadata;
        if (error) {
            segment.error = true;
            segment.fault = error.name === 'ServiceError';
            segment.throttle = error.name === 'ThrottleError';
        }
        await this.sendSegmentToXRay(segment);
        this.activeSegments.delete(segmentId);
        logger_1.logger.debug('X-Ray segment ended', {
            segmentId,
            name: segment.name,
            duration: segment.endTime - segment.startTime,
            error: !!error,
            metadata: Object.keys(metadata || {}),
        });
    }
    addAnnotation(segmentId, key, value) {
        if (!this.config.enableTracing)
            return;
        const segment = this.activeSegments.get(segmentId);
        if (!segment)
            return;
        if (!segment.annotations) {
            segment.annotations = {};
        }
        segment.annotations[key] = value;
    }
    addMetadata(segmentId, namespace, data) {
        if (!this.config.enableTracing)
            return;
        const segment = this.activeSegments.get(segmentId);
        if (!segment)
            return;
        if (!segment.metadata) {
            segment.metadata = {};
        }
        segment.metadata[namespace] = data;
    }
    startSubsegment(parentSegmentId, name, annotations) {
        if (!this.config.enableTracing || !this.config.enableSubsegments) {
            return parentSegmentId;
        }
        const parentSegment = this.activeSegments.get(parentSegmentId);
        if (!parentSegment) {
            logger_1.logger.warn('Attempted to create subsegment for non-existent parent', { parentSegmentId });
            return parentSegmentId;
        }
        const subsegmentId = this.generateSegmentId();
        const subsegment = {
            id: subsegmentId,
            name,
            startTime: Date.now(),
            parentId: parentSegmentId,
            annotations,
        };
        this.activeSegments.set(subsegmentId, subsegment);
        parentSegment.subsegments = parentSegment.subsegments || [];
        parentSegment.subsegments.push(subsegment);
        return subsegmentId;
    }
    async traceOperation(name, operation, requestId, parentSegmentId, annotations) {
        const segmentId = this.startSegment(name, requestId, parentSegmentId, annotations);
        try {
            const result = await operation();
            await this.endSegment(segmentId, { success: true });
            return result;
        }
        catch (error) {
            await this.endSegment(segmentId, { success: false }, error);
            throw error;
        }
    }
    traceSync(name, operation, requestId, parentSegmentId, annotations) {
        const segmentId = this.startSegment(name, requestId, parentSegmentId, annotations);
        try {
            const result = operation();
            this.endSegment(segmentId, { success: true });
            return result;
        }
        catch (error) {
            this.endSegment(segmentId, { success: false }, error);
            throw error;
        }
    }
    getActiveSegmentCount() {
        return this.activeSegments.size;
    }
    getSegmentInfo(segmentId) {
        return this.activeSegments.get(segmentId);
    }
    generateSegmentId() {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    async sendSegmentToXRay(segment) {
        try {
            const traceDocument = {
                trace_id: this.generateTraceId(),
                id: segment.id,
                name: segment.name,
                start_time: segment.startTime / 1000,
                end_time: segment.endTime ? segment.endTime / 1000 : undefined,
                parent_id: segment.parentId,
                annotations: segment.annotations,
                metadata: segment.metadata,
                error: segment.error,
                fault: segment.fault,
                throttle: segment.throttle,
                subsegments: segment.subsegments,
            };
            logger_1.logger.debug('X-Ray trace document created', {
                traceId: traceDocument.trace_id,
                segmentId: segment.id,
                name: segment.name,
                duration: segment.endTime ? segment.endTime - segment.startTime : undefined,
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to send segment to X-Ray', error, {
                segmentId: segment.id,
                name: segment.name,
            });
        }
    }
    generateTraceId() {
        const timestamp = Math.floor(Date.now() / 1000).toString(16);
        const randomPart = Math.random().toString(16).substr(2, 24);
        return `1-${timestamp}-${randomPart}`;
    }
    async cleanup() {
        for (const [segmentId, segment] of this.activeSegments.entries()) {
            logger_1.logger.warn('Cleaning up active segment', { segmentId, name: segment.name });
            await this.endSegment(segmentId, { cleanup: true });
        }
        this.activeSegments.clear();
    }
}
exports.XRayTracer = XRayTracer;
function trace(name) {
    return function (target, propertyKey, descriptor) {
        const originalMethod = descriptor.value;
        const traceName = name || `${target.constructor.name}.${propertyKey}`;
        descriptor.value = async function (...args) {
            const tracer = exports.defaultXRayTracer;
            const requestId = args.find(arg => typeof arg === 'string' && arg.includes('-')) || 'unknown';
            return tracer.traceOperation(traceName, () => originalMethod.apply(this, args), requestId);
        };
        return descriptor;
    };
}
exports.defaultXRayTracer = new XRayTracer({
    serviceName: process.env.SERVICE_NAME || 'tts-api-service',
    enableTracing: process.env.ENABLE_XRAY_TRACING !== 'false',
    sampleRate: parseFloat(process.env.XRAY_SAMPLE_RATE || '0.1'),
});
//# sourceMappingURL=xray-tracing.js.map