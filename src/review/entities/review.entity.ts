import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

/**
 * Reseña que un participante deja sobre el otro al terminar una transacción.
 *
 * Las columnas siguen la migración InitialSchema de Trendy. La restricción
 * UNIQUE (transactionId, reviewerId) impide reseñar dos veces la misma
 * transacción. `transactionId` no tiene llave foránea en la base, por eso aquí
 * no se declara la relación con Transaction (se resuelve con DataLoader).
 */
@Entity()
@Unique(['transactionId', 'reviewerId'])
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  transactionId: string;

  /** Autor de la reseña. */
  @Column({ type: 'uuid' })
  reviewerId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reviewerId' })
  reviewer: User;

  /** Usuario reseñado: la otra persona de la transacción. */
  @Column({ type: 'uuid' })
  targetUserId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'targetUserId' })
  targetUser: User;

  /** Calificación entera de 1 a 5. */
  @Column({ type: 'integer' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
