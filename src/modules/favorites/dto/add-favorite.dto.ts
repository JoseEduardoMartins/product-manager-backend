import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class AddFavoriteDto {
  @ApiProperty({ required: true })
  @IsInt()
  @Min(1)
  product_id: number;
}
