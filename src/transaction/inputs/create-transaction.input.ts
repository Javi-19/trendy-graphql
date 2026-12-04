import { Field, ID, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { trim } from '../../common/transforms/string.transforms';

/** Datos para que un comprador inicie una transacción sobre un producto. */
@InputType({ description: 'Datos para iniciar la compra de un producto.' })
export class CreateTransactionInput {
  @Field(() => ID, { description: 'Producto que se quiere comprar (UUID).' })
  @IsUUID()
  productId: string;

  @Field(() => String, {
    nullable: true,
    description: 'Mensaje opcional para el vendedor (máximo 500 caracteres).',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
