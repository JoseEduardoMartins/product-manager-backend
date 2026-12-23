import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

/** Carrinho do usuário logado: toda operação é escopada a `req.user.id`. */
@ApiTags('Cart')
@ApiSecurity('token')
@OwnScope()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @ApiOperation({ description: 'Itens do carrinho e total.', tags: ['Cart'] })
  @Get()
  find(@Req() request: Request) {
    return this.cartService.find(request.user.id);
  }

  @ApiOperation({
    description: 'Quantidade de itens (soma das quantidades) para o ícone.',
    tags: ['Cart'],
  })
  @Get('count')
  async count(@Req() request: Request) {
    return { count: await this.cartService.count(request.user.id) };
  }

  @ApiOperation({
    description: 'Adiciona um produto (soma se já estiver no carrinho).',
    tags: ['Cart'],
  })
  @Post('items')
  @HttpCode(HttpStatus.CREATED)
  add(@Body() addCartItemDto: AddCartItemDto, @Req() request: Request) {
    return this.cartService.add(request.user.id, addCartItemDto);
  }

  @ApiOperation({
    description: 'Altera a quantidade de um item.',
    tags: ['Cart'],
  })
  @Patch('items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCartItemDto: UpdateCartItemDto,
    @Req() request: Request,
  ) {
    const response = await this.cartService.update(
      request.user.id,
      id,
      updateCartItemDto,
    );

    if (response === null) throw new NotFoundException('Not found');
  }

  @ApiOperation({ description: 'Remove um item.', tags: ['Cart'] })
  @Delete('items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    const response = await this.cartService.remove(request.user.id, id);

    if (response === null) throw new NotFoundException('Not found');
  }

  @ApiOperation({ description: 'Esvazia o carrinho.', tags: ['Cart'] })
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  clear(@Req() request: Request) {
    return this.cartService.clear(request.user.id);
  }
}
