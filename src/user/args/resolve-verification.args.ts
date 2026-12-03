import { ArgsType, Field, ID } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';
import { VerificationDecisionInput } from '../inputs/verification.input';

/**
 * Argumentos de resolveVerification. `userId` e `input` van en una sola clase
 * porque el ValidationPipe valida cada `@Args()` sin nombre con todos los
 * argumentos de la operación (ver UpdateProductArgs).
 */
@ArgsType()
export class ResolveVerificationArgs {
  @Field(() => ID, { description: 'Usuario cuya solicitud se resuelve.' })
  @IsUUID()
  userId: string;

  @Field(() => VerificationDecisionInput, { description: 'Decisión.' })
  @ValidateNested()
  @Type(() => VerificationDecisionInput)
  input: VerificationDecisionInput;
}
