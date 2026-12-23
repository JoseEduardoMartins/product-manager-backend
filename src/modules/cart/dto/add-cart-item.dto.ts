import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_CART_QUANTITY = 99;

export class AddCartItemDto {
  @ApiProperty({ required: true })
  @IsInt()
  @Min(1)
  product_id: number;

  @ApiProperty({ required: true, minimum: 1, maximum: MAX_CART_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(MAX_CART_QUANTITY)
  quantity: number;
}
