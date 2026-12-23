import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  HttpException,
  ParseIntPipe,
  NotFoundException,
  Req,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { IsNull, Not, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { ApiTags, ApiSecurity, ApiOperation } from '@nestjs/swagger';
import { getParams } from '../../common/helpers/params';
import { canManageOthers } from '../../common/access/access';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { AddressService } from './address.service';
import { FindAddressDto } from './dto/find-address.dto';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';

@ApiTags('Address')
@ApiSecurity('token')
@OwnScope()
@Controller('address')
export class AddressController {
  constructor(
    private readonly addressService: AddressService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Endereço de outro usuário é dado pessoal: sem a feature da rota (admin),
   * responde 404 como se não existisse. Endereços sem dono (ex.: de empresas) seguem acessíveis.
   */
  private async assertNotOthersAddress(request: Request, id: number) {
    if (canManageOthers(request)) return;

    const owner = await this.userRepository.findOne({
      select: ['id'],
      where: { address_id: id },
    });

    if (owner && owner.id !== request.user?.id)
      throw new NotFoundException('Not found');
  }

  @ApiOperation({
    description: 'Listagem de endereços utilizando filtros.',
    tags: ['Address'],
  })
  @Get()
  async find(@Req() request: Request, @Query() query?: FindAddressDto) {
    const params = getParams(query);
    if (canManageOthers(request)) return this.addressService.find(params);

    const [addresses, others] = await Promise.all([
      this.addressService.find(params),
      this.userRepository.find({
        select: ['address_id'],
        where: { address_id: Not(IsNull()), id: Not(request.user?.id ?? 0) },
      }),
    ]);

    const hidden = new Set(others.map(({ address_id }) => address_id));
    return addresses.filter(({ id }) => !hidden.has(id));
  }

  @ApiOperation({
    description: 'Listagem de endereço utilizando id.',
    tags: ['Address'],
  })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    await this.assertNotOthersAddress(request, id);
    return this.addressService.findOne(id);
  }

  @ApiOperation({
    description: 'Criação de endereço.',
    tags: ['Address'],
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createAddressDto: CreateAddressDto) {
    return this.addressService.create(createAddressDto);
  }

  @ApiOperation({
    description: 'Atualização de endereço.',
    tags: ['Address'],
  })
  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAddressDto: UpdateAddressDto,
    @Req() request: Request,
  ) {
    await this.assertNotOthersAddress(request, id);
    const response = await this.addressService.update(id, updateAddressDto);

    if (response === null)
      throw new HttpException('Not found', HttpStatus.NOT_FOUND);
  }

  @ApiOperation({
    description: 'Deleção de endereço.',
    tags: ['Address'],
  })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    await this.assertNotOthersAddress(request, id);
    const response = await this.addressService.remove(id);

    if (response === null)
      throw new HttpException('Not found', HttpStatus.NOT_FOUND);
  }
}
