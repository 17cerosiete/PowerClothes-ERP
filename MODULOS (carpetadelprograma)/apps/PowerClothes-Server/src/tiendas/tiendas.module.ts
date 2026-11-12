import { Module } from '@nestjs/common';
import { TiendasController } from './tiendas.controller';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [TiendasController],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class TiendasModule {}
