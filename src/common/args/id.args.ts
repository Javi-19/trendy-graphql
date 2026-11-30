import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

/** Argumento `id` de las operaciones que buscan un registro por su UUID. */
@ArgsType()
export class IdArgs {
  @Field(() => ID, { description: 'Identificador (UUID).' })
  @IsUUID()
  id: string;
}
