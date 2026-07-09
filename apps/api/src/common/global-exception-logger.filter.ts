import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2);
  } catch {
    return String(value);
  }
}

function redactPassword(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const obj = body as Record<string, unknown>;
  if ('password' in obj) {
    return {
      ...obj,
      password: obj.password ? '[REDACTED]' : obj.password,
    };
  }
  return obj;
}

@Catch()
export class GlobalExceptionLoggerFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    const httpStatus = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const name = exception instanceof Error ? exception.name : 'UnknownError';
    const message = exception instanceof Error ? exception.message : safeStringify(exception);
    const stack = exception instanceof Error ? exception.stack : undefined;

    // eslint-disable-next-line no-console
    console.error('\n[GlobalExceptionLoggerFilter] HTTP_EXCEPTION', {
      time: new Date().toISOString(),
      method: req?.method,
      url: (req as any)?.originalUrl,
      statusCode: httpStatus,
      exception: { name, message },
      requestBody: redactPassword((req as any)?.body),
    });

    if (exception instanceof Error) {
      // eslint-disable-next-line no-console
      console.error('[GlobalExceptionLoggerFilter] STACK_TRACE', stack);
      // eslint-disable-next-line no-console
      console.error(exception);
    } else {
      // eslint-disable-next-line no-console
      console.error('[GlobalExceptionLoggerFilter] NON_ERROR_EXCEPTION', exception);
    }

    // Do NOT rethrow. Global filters that rethrow HttpExceptions can break the request
    // pipeline in unexpected ways (and may contribute to process instability).
    // Only write response if headers aren't already sent.
    if (!res.headersSent) {
      res.status(httpStatus);
      res.json({
        statusCode: httpStatus,
        message:
          exception instanceof HttpException ? exception.message : 'Internal server error',
      });
    }
  }
}


