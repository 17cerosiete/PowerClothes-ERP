import { BadRequestException, Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { PrismaService } from '../prisma/prisma.service';

const FUENTES_PERMITIDAS = new Set(['Arial', 'Times New Roman', 'Courier New', 'Verdana']);

@Controller('etiquetas')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class EtiquetasPlantillasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('plantillas')
  listarPlantillas() {
    return this.prisma.plantillaEtiqueta.findMany({
      include: { elementos: { orderBy: { orden: 'asc' } } },
      orderBy: [{ esPredeterminada: 'desc' }, { nombre: 'asc' }],
    });
  }

  @Put('plantillas/:id')
  actualizarPlantilla(@Param('id') id: string, @Body() body: {
    margenXMM: number;
    margenYMM: number;
    etiquetasPorRegistro: number;
    fuentePrincipal: string;
  }) {
    for (const [campo, valor] of [['margenXMM', body.margenXMM], ['margenYMM', body.margenYMM]] as const) {
      if (!Number.isFinite(Number(valor)) || Number(valor) < 0 || Number(valor) > 20) {
        throw new BadRequestException(`${campo} debe estar entre 0 y 20 mm`);
      }
    }
    if (!Number.isInteger(body.etiquetasPorRegistro) || body.etiquetasPorRegistro < 1 || body.etiquetasPorRegistro > 20) {
      throw new BadRequestException('Las etiquetas por registro deben estar entre 1 y 20');
    }
    if (!FUENTES_PERMITIDAS.has(body.fuentePrincipal)) {
      throw new BadRequestException('La fuente indicada no está disponible para impresión');
    }

    return this.prisma.plantillaEtiqueta.update({
      where: { id },
      data: {
        margenXMM: new Prisma.Decimal(body.margenXMM),
        margenYMM: new Prisma.Decimal(body.margenYMM),
        etiquetasPorRegistro: body.etiquetasPorRegistro,
        fuentePrincipal: body.fuentePrincipal,
      },
      include: { elementos: { orderBy: { orden: 'asc' } } },
    });
  }
}
