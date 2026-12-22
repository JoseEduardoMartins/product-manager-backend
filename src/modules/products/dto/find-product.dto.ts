import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsArray,
  IsBoolean,
  IsNumber,
  Length,
  IsOptional,
} from 'class-validator';
import { GenericParamsDto } from '../../../common/dtos/generic-params.dto';

const toBoolean = ({ value }) =>
  value === true || value === 'true'
    ? true
    : value === false || value === 'false'
      ? false
      : value;

class FilterProductDto {
  @ApiProperty({ required: false })
  @IsString()
  @Length(0, 150)
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @Length(0, 150)
  @IsOptional()
  brand?: string;

  @ApiProperty({ required: false })
  @IsBoolean()
  @Transform(toBoolean)
  @IsOptional()
  is_active?: boolean;

  @ApiProperty({ required: false })
  @IsNumber()
  @Transform(({ value }) => Number(value))
  @IsOptional()
  category_id?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @Transform(({ value }) => Number(value))
  @IsOptional()
  company_id?: number;
}

export class ParamsProductDto extends GenericParamsDto<FilterProductDto> {}

export class FindProductDto extends FilterProductDto {
  @ApiProperty({ required: false })
  @IsArray()
  @IsOptional()
  select?: Array<string>;
}
