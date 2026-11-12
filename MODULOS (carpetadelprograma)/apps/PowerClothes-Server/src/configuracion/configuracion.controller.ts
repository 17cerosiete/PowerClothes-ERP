import { BadRequestException, Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('configuracion')
@UseGuards(SessionGuard)
@RequireRoles('administrador')
export class ConfiguracionController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async resumen() {
    const [empresas, tiposIva, tiendas, impresoras] = await Promise.all([
      this.prisma.empresa.findMany({ orderBy: { nombre: 'asc' } }),
      this.prisma.tipoIva.findMany({ orderBy: { porcentaje: 'asc' } }),
      this.prisma.tienda.findMany({ orderBy: { codigo: 'asc' } }),
      this.prisma.impresora.findMany({ include: { tienda: true }, orderBy: { codigo: 'asc' } }),
    ]);
    return { empresas, tiposIva, tiendas, impresoras };
  }

  @Get('tipos-iva')
  tiposIva() { return this.prisma.tipoIva.findMany({ orderBy: { porcentaje: 'asc' } }); }

  @Post('tipos-iva')
  crearTipoIva(@Body() body: { clave: string; nombre: string; porcentaje: number; activo?: boolean }) {
    this.validarPorcentaje(body.porcentaje);
    return this.prisma.tipoIva.create({ data: { ...body, porcentaje: new Prisma.Decimal(body.porcentaje), activo: body.activo ?? true } });
  }

  @Put('tipos-iva/:id')
  actualizarTipoIva(@Param('id') id: string, @Body() body: { clave?: string; nombre?: string; porcentaje?: number; activo?: boolean }) {
    if (body.porcentaje !== undefined) this.validarPorcentaje(body.porcentaje);
    return this.prisma.tipoIva.update({ where: { id }, data: { ...body, porcentaje: body.porcentaje === undefined ? undefined : new Prisma.Decimal(body.porcentaje) } });
  }

  @Post('empresas')
  crearEmpresa(@Body() body: { nombre: string; cif?: string; direccion?: string; telefono?: string; email?: string }) {
    return this.prisma.empresa.create({ data: body });
  }

  @Put('empresas/:id')
  actualizarEmpresa(@Param('id') id: string, @Body() body: { nombre?: string; cif?: string; direccion?: string; telefono?: string; email?: string }) {
    return this.prisma.empresa.update({ where: { id }, data: body });
  }

  @Post('tiendas')
  crearTienda(@Body() body: { codigo: string; nombre: string; direccion?: string; telefono?: string; activa?: boolean }) {
    return this.prisma.tienda.create({ data: { ...body, activa: body.activa ?? true } });
  }

  @Put('tiendas/:id')
  actualizarTienda(@Param('id') id: string, @Body() body: { codigo?: string; nombre?: string; direccion?: string; telefono?: string; activa?: boolean }) {
    return this.prisma.tienda.update({ where: { id }, data: body });
  }

  @Post('impresoras')
  crearImpresora(@Body() body: { codigo: string; nombre: string; tipo: string; conexion?: string; tiendaId?: string; activa?: boolean }) {
    return this.prisma.impresora.create({ data: { ...body, activa: body.activa ?? true } });
  }

  @Put('impresoras/:id')
  actualizarImpresora(@Param('id') id: string, @Body() body: { codigo?: string; nombre?: string; tipo?: string; conexion?: string; tiendaId?: string | null; activa?: boolean }) {
    return this.prisma.impresora.update({ where: { id }, data: body });
  }

  private validarPorcentaje(valor: number) {
    if (!Number.isFinite(Number(valor)) || Number(valor) < 0 || Number(valor) > 100) {
      throw new BadRequestException('El IVA debe estar entre 0 y 100');
    }
  }
}
