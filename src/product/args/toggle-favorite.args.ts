import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

/** Argumentos de `toggleFavorite`. */
@ArgsType()
export class ToggleFavoriteArgs {
  @Field(() => ID, { description: 'Producto que se marca o desmarca.' })
  @IsUUID()
  productId: string;
}
