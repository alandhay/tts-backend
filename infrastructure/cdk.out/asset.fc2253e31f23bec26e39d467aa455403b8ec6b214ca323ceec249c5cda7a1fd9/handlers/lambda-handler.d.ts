import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
export declare const handler: (event: APIGatewayProxyEvent, context: Context) => Promise<APIGatewayProxyResult>;
declare function routeRequest(event: APIGatewayProxyEvent, context: Context, securityResult?: any): Promise<APIGatewayProxyResult>;
declare function handleSynthesizeRequest(event: APIGatewayProxyEvent, context: Context, securityResult?: any): Promise<APIGatewayProxyResult>;
declare function handleHealthCheck(event: APIGatewayProxyEvent, context: Context, securityResult?: any): Promise<APIGatewayProxyResult>;
declare function handleMetricsRequest(event: APIGatewayProxyEvent, context: Context, securityResult?: any): Promise<APIGatewayProxyResult>;
export { routeRequest, handleSynthesizeRequest, handleHealthCheck, handleMetricsRequest, };
//# sourceMappingURL=lambda-handler.d.ts.map