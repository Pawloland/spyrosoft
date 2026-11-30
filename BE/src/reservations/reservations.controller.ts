import { Controller, Get, Post, Delete, Param, Body, Req, ParseIntPipe, HttpCode, HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { ReservationsService } from './reservations.service.js';
import type { CreateReservationDto, ReservationResponse } from './reservations.service.js';
import { AuthService } from '../auth/auth.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';

@Controller('reservations')
export class ReservationsController {
  constructor(
    private readonly reservationsService: ReservationsService,
    private readonly authService: AuthService,
  ) {}

  @Get()
  async findAll(@Req() req: Request): Promise<ReservationResponse[]> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    let userId: number | undefined;

    if (token) {
      try {
        const session = await this.authService.validateSession(token);
        userId = session.user.id;
      } catch (error) {
        if (!(error instanceof ApiException) || error.errorCode !== ErrorCode.UNAUTHORIZED) {
          throw error;
        }
      }
    }

    return this.reservationsService.findAll(userId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateReservationDto,
    @Req() req: Request,
  ): Promise<ReservationResponse> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    const session = await this.authService.validateSession(token);
    return this.reservationsService.create(dto, session.user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ): Promise<{ success: boolean }> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    const session = await this.authService.validateSession(token);
    return this.reservationsService.remove(id, session.user.id);
  }
}
