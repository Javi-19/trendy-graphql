import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { trim } from '../../common/transforms/string.transforms';
import { VerificationDecision } from '../interfaces/user-service.interfaces';

/** Largo máximo del motivo (columna varchar(300)). */
export const MAX_REASON_LENGTH = 300;

/** Decisión de un moderador sobre una solicitud de verificación. */
@InputType({ description: 'Decisión sobre una solicitud de verificación.' })
export class VerificationDecisionInput implements VerificationDecision {
  @Field({ description: 'true aprueba la identidad; false la rechaza.' })
  @IsBoolean()
  approved: boolean;

  /**
   * Obligatorio al rechazar: la persona lo ve en su perfil para saber qué
   * corregir. Al aprobar es opcional y no se guarda.
   */
  @Field(() => String, {
    nullable: true,
    description:
      'Motivo, de hasta 300 caracteres. Obligatorio si approved es false.',
  })
  @Transform(trim)
  // Se valida al rechazar (obligatorio) o si se envió (formato y largo).
  @ValidateIf(
    (input: VerificationDecisionInput) =>
      input.approved === false || input.reason !== undefined,
  )
  @IsNotEmpty({ message: 'reason es obligatorio cuando se rechaza' })
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string;
}
