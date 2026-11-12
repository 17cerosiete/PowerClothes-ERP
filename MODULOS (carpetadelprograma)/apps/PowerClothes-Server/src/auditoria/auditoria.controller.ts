import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('auditoria')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class AuditoriaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll(@Query('entidad') entidad?: string, @Query('entidadId') entidadId?: string) {
    return this.prisma.auditoria.findMany({
      where: { ...(entidad ? { entidad } : {}), ...(entidadId ? { entidadId } : {}) },
      include: { usuario: { select: { id: true, nombre: true, nombreUsuario: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
