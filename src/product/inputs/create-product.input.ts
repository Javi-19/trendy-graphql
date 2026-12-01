import { Field, Float, InputType, Int } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { trim } from '../../common/transforms/string.transforms';
import { ProductCondition } from '../enums/product-condition.enum';
import { IsProductPhoto } from '../validators/is-product-photo';
import { GeoPointInput } from './geo-point.input';

/** Datos para publicar un producto. El vendedor es el usuario autenticado. */
@InputType({ description: 'Datos para publicar un producto.' })
export class CreateProductInput {
  @Field({ description: 'Título, de 3 a 80 caracteres.' })
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  title: string;

  @Field({ description: 'Descripción, de máximo 1000 caracteres.' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;

  // Sin valores por defecto en la clase: UpdateProductInput los heredaría y un
  // cambio sin precio lo pondría en 0. Si se omiten, la base usa 0 y false.
  @Field(() => Int, {
    nullable: true,
    description:
      'Precio en pesos, entero mayor o igual que 0; si se omite es 0 (donación o trueque).',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_000_000_000)
  price?: number;

  @Field(() => Boolean, {
    nullable: true,
    description: 'Indica si se acepta trueque; por defecto false.',
  })
  @IsOptional()
  @IsBoolean()
  acceptsBarter?: boolean;

  @Field({ description: 'Categoría, de máximo 60 caracteres.' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category: string;

  @Field(() => ProductCondition, { description: 'Estado físico.' })
  @IsEnum(ProductCondition)
  condition: ProductCondition;

  @Field(() => GeoPointInput, { description: 'Ubicación del producto.' })
  @ValidateNested()
  @Type(() => GeoPointInput)
  location: GeoPointInput;

  @Field({ description: 'Barrio del producto (filtro hiperlocal).' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  neighborhoodId: string;

  @Field(() => String, {
    nullable: true,
    description:
      'Foto: URL http(s), imagen como data URL o ruta del catálogo de ejemplo.',
  })
  @IsOptional()
  @IsProductPhoto()
  photoUrl?: string | null;

  @Field(() => Float, {
    nullable: true,
    description: 'Peso estimado en kilogramos (mayor que 0, hasta 100 000).',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(100_000)
  estimatedWeightKg?: number | null;
}
