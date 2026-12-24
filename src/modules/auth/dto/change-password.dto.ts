import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ required: true })
  @IsString()
  @Length(1, 300)
  current_password: string;

  @ApiProperty({ required: true })
  @IsString()
  @Length(8, 300)
  password: string;
}
