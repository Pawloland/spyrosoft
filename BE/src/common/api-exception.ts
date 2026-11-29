import { HttpException, HttpStatus } from '@nestjs/common';

export enum ErrorCode {
  INVALID_INPUT = 'INVALID_INPUT',
  INVALID_DATE_FORMAT = 'INVALID_DATE_FORMAT',
  START_TIME_IN_PAST = 'START_TIME_IN_PAST',
  INVALID_DURATION = 'INVALID_DURATION',
  CHARGER_NOT_FOUND = 'CHARGER_NOT_FOUND',
  CHARGER_ALREADY_RESERVED = 'CHARGER_ALREADY_RESERVED',
  RESERVATION_NOT_FOUND = 'RESERVATION_NOT_FOUND',
  CANNOT_CANCEL_PAST_RESERVATION = 'CANNOT_CANCEL_PAST_RESERVATION',
  EXTERNAL_API_ERROR = 'EXTERNAL_API_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  USER_ALREADY_EXISTS = 'USER_ALREADY_EXISTS',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  FORBIDDEN = 'FORBIDDEN',
}

export class ApiException extends HttpException {
  readonly errorCode: ErrorCode;

  constructor(errorCode: ErrorCode, message: string, status: HttpStatus = HttpStatus.BAD_REQUEST) {
    super({ statusCode: status, errorCode, message }, status);
    this.errorCode = errorCode;
  }
}
