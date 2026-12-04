import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import type { GeoJsonPoint } from '../../product/interfaces/geo.interface';
import { User } from '../../user/entities/user.entity';
import { TransactionStatus } from '../enums/transaction-status.enum';

/**
 * Transacción entre un comprador y el vendedor de un producto (módulo 2).
 *
 * Las columnas siguen las migraciones de Trendy (InitialSchema,
 * MeetingAgreement, MeetingRejection y ExchangeConfirmation) más
 * AddTransactionMeetingPoint, que agrega el punto de encuentro geográfico.
 * Las llaves foráneas son `ON DELETE RESTRICT`: no se puede borrar un
 * producto ni un usuario que tenga transacciones.
 */
@Entity()
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'productId' })
  product: Product;

  @Index()
  @Column({ type: 'uuid' })
  buyerId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'buyerId' })
  buyer: User;

  /** Copia del vendedor del producto al crear la transacción. */
  @Index()
  @Column({ type: 'uuid' })
  sellerId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'sellerId' })
  seller: User;

  @Index()
  @Column({ type: 'text', default: TransactionStatus.PENDING })
  status: TransactionStatus;

  /** Mensaje opcional del comprador al crear la transacción. */
  @Column({ type: 'text', nullable: true })
  message: string | null;

  /** Punto seguro del catálogo de Trendy REST; se conserva por compatibilidad. */
  @Column({ type: 'text', nullable: true })
  safePointId: string | null;

  /** Punto de encuentro acordado. PostGIS geography(Point, 4326), GeoJSON [lng, lat]. */
  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  meetingPoint: GeoJsonPoint | null;

  /** Fecha y hora del encuentro. En la base la columna se llama `scheduledTime`. */
  @Column({ name: 'scheduledTime', type: 'timestamptz', nullable: true })
  meetingAt: Date | null;

  /** Quién propuso el punto de encuentro actual. */
  @Column({ type: 'uuid', nullable: true })
  proposedById: string | null;

  /** Cuándo quedó acordado el punto de encuentro. */
  @Column({ type: 'timestamptz', nullable: true })
  agreedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  rejectedById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  rejectedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  rejectedSafePointId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  rejectedScheduledTime: Date | null;

  /** Cuándo el vendedor confirmó la entrega. */
  @Column({ type: 'timestamptz', nullable: true })
  sellerConfirmedAt: Date | null;

  /** Cuándo el comprador confirmó que recibió el producto. */
  @Column({ type: 'timestamptz', nullable: true })
  buyerConfirmedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
