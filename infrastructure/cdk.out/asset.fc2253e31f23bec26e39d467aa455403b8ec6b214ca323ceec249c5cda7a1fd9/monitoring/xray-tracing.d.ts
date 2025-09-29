export interface TraceSegment {
    id: string;
    name: string;
    startTime: number;
    endTime?: number;
    parentId?: string;
    annotations?: Record<string, string | number | boolean>;
    metadata?: Record<string, any>;
    error?: boolean;
    fault?: boolean;
    throttle?: boolean;
    subsegments?: TraceSegment[];
}
export interface XRayConfig {
    serviceName: string;
    enableTracing: boolean;
    sampleRate: number;
    enableSubsegments: boolean;
}
export declare class XRayTracer {
    private config;
    private activeSegments;
    private xrayClient?;
    constructor(config?: Partial<XRayConfig>);
    private initializeXRay;
    startSegment(name: string, requestId: string, parentId?: string, annotations?: Record<string, string | number | boolean>): string;
    endSegment(segmentId: string, metadata?: Record<string, any>, error?: Error): Promise<void>;
    addAnnotation(segmentId: string, key: string, value: string | number | boolean): void;
    addMetadata(segmentId: string, namespace: string, data: Record<string, any>): void;
    startSubsegment(parentSegmentId: string, name: string, annotations?: Record<string, string | number | boolean>): string;
    traceOperation<T>(name: string, operation: () => Promise<T>, requestId: string, parentSegmentId?: string, annotations?: Record<string, string | number | boolean>): Promise<T>;
    traceSync<T>(name: string, operation: () => T, requestId: string, parentSegmentId?: string, annotations?: Record<string, string | number | boolean>): T;
    getActiveSegmentCount(): number;
    getSegmentInfo(segmentId: string): TraceSegment | undefined;
    private generateSegmentId;
    private sendSegmentToXRay;
    private generateTraceId;
    cleanup(): Promise<void>;
}
export declare function trace(name?: string): (target: any, propertyKey: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
export declare const defaultXRayTracer: XRayTracer;
//# sourceMappingURL=xray-tracing.d.ts.map