import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { ConfirmAuthDto } from './confirm-auth.dto';

export class ResetPasswordDto extends ConfirmAuthDto {
  @ApiProperty({ required: true })
  @IsString()
  @Length(8, 300)
  password: string;
}
