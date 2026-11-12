import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../prisma/prisma.module';
import { AutomatizacionesController } from './automatizaciones.controller';
import { AutomatizacionesService } from './automatizaciones.service';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule],
  controllers: [AutomatizacionesController],
  providers: [AutomatizacionesService],
  exports: [AutomatizacionesService],
})
export class AutomatizacionesModule {}