import { Body, Controller, ForbiddenException, Get, Headers, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { RequireRoles } from './roles.decorator';
import { SessionGuard } from './session.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  login(@Body() body: { nombreUsuario: string; password: string }, @Headers('x-pc') pc?: string) {
    return this.auth.iniciarSesion(body.nombreUsuario, body.password, pc);
  }

  @Post('logout')
  async logout(@Headers('authorization') authorization?: string) {
    await this.auth.cerrarSesion(this.token(authorization));
    return { ok: true };
  }

  @Get('sesion')
  sesion(@Headers('authorization') authorization?: string) {
    return this.auth.sesionActiva(this.token(authorization));
  }

  @Post('heartbeat')
  heartbeat(@Headers('authorization') authorization?: string) {
    return this.auth.heartbeat(this.token(authorization));
  }

  @Get('sesiones-activas')
  @UseGuards(SessionGuard)
  @RequireRoles('administrador', 'encargado')
  sesionesActivas() {
    return this.auth.sesionesActivas();
  }

  // Solo para la ventana local de PowerClothes-Server. No se expone a la red.
  @Get('monitor/sesiones')
  monitorSesiones(@Req() request: Request) {
    const ip = request.ip ?? '';
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)) {
      throw new ForbiddenException('Solo disponible desde el servidor local');
    }
    return this.auth.sesionesActivas();
  }

  private token(authorization?: string) {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Falta el token de sesión');
    return authorization.slice(7);
  }
}
