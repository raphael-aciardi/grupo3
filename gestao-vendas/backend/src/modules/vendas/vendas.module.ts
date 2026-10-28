import { Module } from '@nestjs/common';
import { ComissoesModule } from '../comissoes/comissoes.module';
import { ProdutosModule } from '../produtos/produtos.module';
import { VendasController } from './vendas.controller';
import { VendasService } from './vendas.service';

@Module({
  imports: [ProdutosModule, ComissoesModule],
  controllers: [VendasController],
  providers: [VendasService],
})
export class VendasModule {}
