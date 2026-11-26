import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { RequireRoles } from '../auth/roles.decorator';
import { CurrentUser, type UsuarioAutenticado } from '../auth/current-user.decorator';
import { SessionGuard } from '../auth/session.guard';
import { CatalogoService } from './catalogo.service';

@Controller('catalogo')
@UseGuards(SessionGuard)
export class CatalogoController {
  constructor(private readonly catalogo: CatalogoService) {}

  @Get('tipologia')
  ver(@Query() query: Record<string, string | undefined>) {
    return this.catalogo.verCatalogo(query);
  }

  @Get('subtipos')
  subtipos() {
    return this.catalogo.listarSubtipos();
  }

  @Get('longitudes')
  longitudes() {
    return this.catalogo.listarLongitudes();
  }

  @Post('subtipos')
  @RequireRoles('administrador', 'encargado')
  crearSubtipo(@Body() body: { seccionId: string; nombre: string; clave?: string }) {
    return this.catalogo.crearSubtipo(body);
  }

  @Put('subtipos/:id')
  @RequireRoles('administrador', 'encargado')
  actualizarSubtipo(@Param('id') id: string, @Body() body: { nombre?: string; activo?: boolean }) {
    return this.catalogo.actualizarSubtipo(id, body);
  }

  @Get('sin-clasificar')
  sinClasificar(@Query() query: { seccionId?: string; temporadaId?: string }) {
    return this.catalogo.sinClasificar(query);
  }

  @Post('clasificar')
  @RequireRoles('administrador', 'encargado')
  clasificar(
    @Body() body: { items: Array<{ articuloId: string; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null; origen?: 'MANUAL' | 'CONSOLA' }> },
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.catalogo.clasificar(body.items, usuario.id);
  }

  @Post('clasificar/ia/vista-previa')
  @RequireRoles('administrador', 'encargado')
  vistaPreviaIA(@Body() body: { seccionId?: string; temporadaId?: string; referencia?: string; soloSinClasificar?: boolean } = {}) {
    return this.catalogo.vistaPreviaIA(body);
  }

  @Post('clasificar/ia')
  @RequireRoles('administrador', 'encargado')
  clasificarIA(
    @Body() body: { seccionId?: string; temporadaId?: string; referencia?: string; soloSinClasificar?: boolean } = {},
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.catalogo.clasificarConIA(body, usuario.id);
  }

  @Get('revision')
  revision() {
    return this.catalogo.revision();
  }

  @Post('revision/:id')
  @RequireRoles('administrador', 'encargado')
  revisar(
    @Param('id') id: string,
    @Body() body: { aceptar: boolean; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null },
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.catalogo.revisar(id, body, usuario.id);
  }
}
