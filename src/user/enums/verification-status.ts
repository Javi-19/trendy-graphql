import { registerEnumType } from '@nestjs/graphql';

/** Estado de la verificación de identidad. */
export enum VerificationStatus {
  UNVERIFIED = 'UNVERIFIED',
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

registerEnumType(VerificationStatus, {
  name: 'VerificationStatus',
  description: 'Estado de la verificación de identidad de un usuario.',
});
