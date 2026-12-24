import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { AddFavoriteDto } from './dto/add-favorite.dto';
import { FavoritesService } from './favorites.service';

/** Favoritos do usuário logado: toda operação é escopada a `req.user.id`. */
@ApiTags('Favorites')
@ApiSecurity('token')
@OwnScope()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @ApiOperation({
    description: 'Favoritos com o produto, do mais recente ao mais antigo.',
    tags: ['Favorites'],
  })
  @Get()
  find(@Req() request: Request) {
    return this.favoritesService.find(request.user.id);
  }

  @ApiOperation({
    description: 'Só os ids dos produtos favoritados.',
    tags: ['Favorites'],
  })
  @Get('ids')
  async ids(@Req() request: Request) {
    return { product_ids: await this.favoritesService.ids(request.user.id) };
  }

  @ApiOperation({
    description: 'Favorita um produto (de novo não duplica).',
    tags: ['Favorites'],
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  add(@Body() { product_id }: AddFavoriteDto, @Req() request: Request) {
    return this.favoritesService.add(request.user.id, product_id);
  }

  @ApiOperation({
    description: 'Tira o produto dos favoritos.',
    tags: ['Favorites'],
  })
  @Delete(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('productId', ParseIntPipe) productId: number,
    @Req() request: Request,
  ) {
    const response = await this.favoritesService.remove(
      request.user.id,
      productId,
    );
    if (response === null) throw new NotFoundException('Not found');
  }
}
