import { Catch, HttpException, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException && status < 500) {
      const body = exception.getResponse();
      message = exception.message;

      if (typeof body === 'string') {
        message = body;
      } else if ('message' in body) {
        if (
          typeof body.message === 'string' ||
          (Array.isArray(body.message) &&
            body.message.every((item: unknown) => typeof item === 'string'))
        ) {
          message = body.message;
        }
      }
    }

    if (status >= 500) {
      this.logger.error(
        exception instanceof Error
          ? (exception.stack ?? exception.message)
          : exception,
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    });
  }
}
