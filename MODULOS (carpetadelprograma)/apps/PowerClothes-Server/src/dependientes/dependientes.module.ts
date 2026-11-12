import { Module } from '@nestjs/common';
import { DependientesController } from './dependientes.controller';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [DependientesController],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class DependientesModule {}
