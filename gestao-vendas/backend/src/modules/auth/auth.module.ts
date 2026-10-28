import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessaoGuard } from './sessao.guard';
import { SessoesService } from './sessoes.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessoesService, { provide: APP_GUARD, useClass: SessaoGuard }],
  exports: [SessoesService],
})
export class AuthModule {}
