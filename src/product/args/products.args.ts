import { ArgsType, Field, Float, InputType, Int } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';
import { trim } from '../../common/transforms/string.transforms';
import { ProductCondition } from '../enums/product-condition.enum';
import { ProductSort } from '../enums/product-sort.enum';
import { GeoPointInput } from '../inputs/geo-point.input';

/** Radio de búsqueda por defecto, en kilómetros. */
export const DEFAULT_RADIUS_KM = 5;

/** Búsqueda por cercanía: un punto y un radio. */
@InputType({ description: 'Punto y radio para buscar productos cercanos.' })
export class NearInput extends GeoPointInput {
  @Field(() => Float, {
    defaultValue: DEFAULT_RADIUS_KM,
    description: 'Radio en kilómetros, de 0.1 a 50.',
  })
  @IsNumber()
  @Min(0.1)
  @Max(50)
  radius: number = DEFAULT_RADIUS_KM;
}

/** Filtros y orden del catálogo de productos disponibles. */
@ArgsType()
export class ProductsArgs extends PaginationArgs {
  @Field(() => String, {
    nullable: true,
    description: 'Texto que debe aparecer en el título o la descripción.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @Field(() => String, { nullable: true, description: 'Solo de este barrio.' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhoodId?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Solo de esta categoría.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @Field(() => ProductCondition, {
    nullable: true,
    description: 'Solo con este estado físico.',
  })
  @IsOptional()
  @IsEnum(ProductCondition)
  condition?: ProductCondition;

  @Field(() => Int, { nullable: true, description: 'Precio mínimo.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  minPrice?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Precio máximo; debe ser mayor o igual que minPrice.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @Field(() => NearInput, {
    nullable: true,
    description:
      'Solo productos dentro del radio; agrega distanceKm a cada resultado.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NearInput)
  near?: NearInput;

  @Field(() => ProductSort, {
    defaultValue: ProductSort.RECENT,
    description: 'Orden de los resultados; DISTANCE requiere near.',
  })
  @IsEnum(ProductSort)
  sort: ProductSort = ProductSort.RECENT;
}
