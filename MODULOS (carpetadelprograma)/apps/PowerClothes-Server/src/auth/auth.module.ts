import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SessionGuard } from './session.guard';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  providers: [PrismaService, AuthService, SessionGuard],
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}
