import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { OrdersService } from './orders.service';

/** Pedidos do usuário logado: toda operação é escopada a `req.user.id`. */
@ApiTags('Orders')
@ApiSecurity('token')
@OwnScope()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @ApiOperation({
    description: 'Pedidos do usuário, do mais recente ao mais antigo.',
    tags: ['Orders'],
  })
  @Get()
  find(@Req() request: Request) {
    return this.ordersService.find(request.user.id);
  }

  @ApiOperation({ description: 'Um pedido do usuário.', tags: ['Orders'] })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    const order = await this.ordersService.findOne(request.user.id, id);
    if (!order) throw new NotFoundException('Not found');
    return order;
  }

  @ApiOperation({
    description:
      'Cancela o pedido enquanto está aguardando pagamento (409 nos demais status).',
    tags: ['Orders'],
  })
  @Patch(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancel(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    const response = await this.ordersService.cancel(request.user.id, id);
    if (response === null) throw new NotFoundException('Not found');
  }

  @ApiOperation({
    description:
      'Finaliza o carrinho: cria o pedido com o endereço do usuário e esvazia o carrinho.',
    tags: ['Orders'],
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Req() request: Request) {
    return this.ordersService.create(request.user.id);
  }
}
