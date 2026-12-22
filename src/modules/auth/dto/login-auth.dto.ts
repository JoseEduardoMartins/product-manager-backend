import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, Length } from 'class-validator';

export class LoginAuthDto {
  @ApiProperty({ required: true })
  @IsEmail()
  @Length(0, 150)
  email: string;

  @ApiProperty({ required: true })
  @IsString()
  @Length(1, 300)
  password: string;
}
