import { InputType, PartialType } from '@nestjs/graphql';
import { CreateProductInput } from './create-product.input';

/**
 * Cambios a un producto: todos los campos son opcionales y conservan las
 * validaciones de CreateProductInput.
 */
@InputType({ description: 'Cambios a un producto publicado.' })
export class UpdateProductInput extends PartialType(CreateProductInput) {}
