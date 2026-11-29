import { Controller, Post, Delete, Body, Req, Res, HttpStatus, HttpCode } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './auth.service.js';

interface AuthBody {
  email?: string;
  password?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: AuthBody): Promise<AuthUser> {
    return this.authService.register(body.email || '', body.password || '');
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: AuthBody,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthUser; expiresAt: Date }> {
    const session = await this.authService.login(body.email || '', body.password || '', 'UTC');

    res.cookie('session_token', session.sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      expires: session.expirationDate,
      path: '/',
    });

    return {
      user: session.user,
      expiresAt: session.expirationDate,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    if (token) {
      await this.authService.logout(token);
    }
    res.clearCookie('session_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
    });
    return { success: true };
  }

  @Delete('account')
  @HttpCode(HttpStatus.OK)
  async deleteAccount(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    const validation = await this.authService.validateSession(token);
    await this.authService.deleteAccount(validation.user.id, token);
    res.clearCookie('session_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
    });
    return { success: true };
  }

  @Post('me')
  @HttpCode(HttpStatus.OK)
  async getCurrentUser(@Req() req: Request): Promise<{ user: AuthUser }> {
    const token = req.cookies?.['session_token'] || req.headers['x-session-token'];
    const validation = await this.authService.validateSession(token);
    return { user: validation.user };
  }
}
