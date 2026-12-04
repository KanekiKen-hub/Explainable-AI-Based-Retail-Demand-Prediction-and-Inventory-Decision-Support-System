import { IsBoolean, IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class CreateStoreDto {
  @IsString()
  @Matches(/^S\d{3}$/)
  id: string;

  @IsString()
  name: string;

  @IsIn(['North', 'South', 'East', 'West'])
  region: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
