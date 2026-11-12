import { BadRequestException, Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, ROLES } from '../auth/auth.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

type UsuarioBody = {
  nombre?: string;
  nombreUsuario?: string;
  rol?: string;
  password?: string;
  activo?: boolean;
};

@Controller('usuarios')
@UseGuards(SessionGuard)
@RequireRoles('administrador')
export class UsuariosController {
  constructor(private readonly prisma: PrismaService, private readonly auth: AuthService) {}

  @Get()
  findAll() {
    return this.prisma.usuario.findMany({ orderBy: { nombreUsuario: 'asc' } });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.usuario.findUnique({ where: { id } });
  }

  @Post()
  create(@Body() body: UsuarioBody) {
    if (!body.nombre || !body.nombreUsuario || !body.password) throw new BadRequestException('Nombre, usuario y contraseña son obligatorios');
    if (body.rol && !ROLES.includes(body.rol as typeof ROLES[number])) throw new BadRequestException('Rol no válido');
    return this.prisma.usuario.create({
      data: { nombre: body.nombre, nombreUsuario: body.nombreUsuario.trim().toLowerCase(), rol: body.rol ?? 'operador', passwordHash: this.auth.crearHash(body.password), activo: body.activo ?? true },
    });
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: UsuarioBody) {
    if (body.rol && !ROLES.includes(body.rol as typeof ROLES[number])) throw new BadRequestException('Rol no válido');
    const { password, ...datos } = body;
    if (datos.nombreUsuario) datos.nombreUsuario = datos.nombreUsuario.trim().toLowerCase();
    return this.prisma.usuario.update({ where: { id }, data: { ...datos, passwordHash: password ? this.auth.crearHash(password) : undefined } });
  }
}
