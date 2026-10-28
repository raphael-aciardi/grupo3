import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { configuracao } from './config/configuracao';
import { validarAmbiente } from './config/validacao-env';
import { ArmazenamentoModule } from './modules/armazenamento/armazenamento.module';
import { AuthModule } from './modules/auth/auth.module';
import { ComissoesModule } from './modules/comissoes/comissoes.module';
import { ProdutosModule } from './modules/produtos/produtos.module';
import { RelatoriosModule } from './modules/relatorios/relatorios.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { VendasModule } from './modules/vendas/vendas.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuracao],
      validate: validarAmbiente,
    }),
    PrismaModule,
    ArmazenamentoModule,
    AuthModule,
    UsuariosModule,
    ProdutosModule,
    VendasModule,
    ComissoesModule,
    RelatoriosModule,
  ],
})
export class AppModule {}
