import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AutomatizacionesService } from './automatizaciones.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('automatizaciones')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class AutomatizacionesController {
  constructor(private readonly service: AutomatizacionesService) {}

  @Get('estado')
  async estado() {
    return { 
      programado: 'Diario 02:00', 
      tareas: ['backup', 'optimizarBD', 'exportarCSV', 'enviarEstadisticas'] 
    };
  }

  @Post('ejecutar-ahora')
  async ejecutarAhora() {
    return this.service.handleNightlyTasks();
  }
}