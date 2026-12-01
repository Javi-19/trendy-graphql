import { Global, Module } from '@nestjs/common';
import { LoadersService } from './loaders.service';

/** Expone LoadersService a los módulos y al contexto de GraphQL. */
@Global()
@Module({
  providers: [LoadersService],
  exports: [LoadersService],
})
export class LoadersModule {}
