import { ArgsType, Field } from '@nestjs/graphql';
import { IsBoolean } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';

/** Cuenta y estado nuevo para setUserActive. */
@ArgsType()
export class SetUserActiveArgs extends IdArgs {
  @Field(() => Boolean, {
    description: 'true reactiva la cuenta; false la desactiva.',
  })
  @IsBoolean()
  isActive: boolean;
}
