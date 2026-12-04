import { ProductCondition } from '../product/enums/product-condition.enum';
import { ProductStatus } from '../product/enums/product-status.enum';
import { TransactionStatus } from '../transaction/enums/transaction-status.enum';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { VerificationStatus } from '../user/enums/verification-status';

/**
 * Usuarios de prueba. Incluye al menos un ADMIN (superadmin), un MODERATOR y
 * dos USER. Las transacciones y las reseñas se agregan cuando se porten sus
 * módulos.
 */
export const seedUsers = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'admin@trendy.local',
    password: 'Admin1234',
    fullName: 'Admin Trendy',
    info: 'Cuenta administradora inicial',
    verificationStatus: VerificationStatus.VERIFIED,
    role: [ValidRoles.ADMIN],
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'moderador@trendy.local',
    password: 'Mod12345',
    fullName: 'Moderador Trendy',
    info: 'Apoya la revision de perfiles y publicaciones',
    verificationStatus: VerificationStatus.VERIFIED,
    role: [ValidRoles.MODERATOR],
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'ana@trendy.local',
    password: 'Ana12345',
    fullName: 'Ana María Gómez',
    info: 'Diseñadora gráfica en Granada. Vendo libros y objetos que ya no uso; prefiero entregas los sábados por la mañana.',
    verificationStatus: VerificationStatus.VERIFIED,
    role: [ValidRoles.USER],
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    email: 'carlos@trendy.local',
    password: 'Carlos12',
    fullName: 'Carlos Ruiz',
    info: 'Trabajo desde casa en San Fernando. Me interesan los muebles pequeños y los trueques por herramientas.',
    verificationStatus: VerificationStatus.UNVERIFIED,
    role: [ValidRoles.USER],
  },
  {
    // Usuario fijo para probar la app móvil (HU-01): demo@trendy.local / Trendy123
    id: '55555555-5555-4555-8555-555555555555',
    email: 'demo@trendy.local',
    password: 'Trendy123',
    fullName: 'Usuario Demo',
    info: 'Cuenta de demostración de la app móvil',
    verificationStatus: VerificationStatus.UNVERIFIED,
    role: [ValidRoles.USER],
  },
  {
    // Demo HU-15 a HU-17: María compra el producto que vende Camilo.
    id: '66666666-6666-4666-8666-666666666666',
    email: 'maria.compradora@trendy.local',
    password: 'Maria2026',
    fullName: 'María Betancourt',
    info: 'Busca muebles y objetos para su apartamento en San Fernando',
    verificationStatus: VerificationStatus.VERIFIED,
    role: [ValidRoles.USER],
  },
  {
    id: '77777777-7777-4777-8777-777777777777',
    email: 'camilo.vendedor@trendy.local',
    password: 'Camilo2026',
    fullName: 'Camilo Martínez',
    info: 'Vende lo que ya no usa en El Ingenio',
    verificationStatus: VerificationStatus.VERIFIED,
    role: [ValidRoles.USER],
  },
  {
    id: '88888888-8888-4888-8888-888888888888', email: 'valentina@trendy.local', password: 'Valen2026',
    fullName: 'Valentina Ríos', info: 'Estudiante de arquitectura en Ciudad Jardín. Estoy organizando mi apartamento y vendo lo que ya no uso.',
    verificationStatus: VerificationStatus.VERIFIED, role: [ValidRoles.USER],
  },
  {
    id: '99999999-9999-4999-8999-999999999999', email: 'santiago@trendy.local', password: 'Santi2026',
    fullName: 'Santiago Caicedo', info: 'Fotógrafo aficionado en La Flora. Puedo mostrar los equipos funcionando antes de la entrega.',
    verificationStatus: VerificationStatus.VERIFIED, role: [ValidRoles.USER],
  },
  {
    id: '12121212-1212-4212-8212-121212121212', email: 'luisa@trendy.local', password: 'Luisa2026',
    fullName: 'Luisa Fernanda Ortiz', info: 'Vivo en El Peñón. Me gustan las plantas y la lectura. Entrego en la tarde con cita previa.',
    verificationStatus: VerificationStatus.UNVERIFIED, role: [ValidRoles.USER],
  },
  {
    id: '13131313-1313-4313-8313-131313131313', email: 'andres@trendy.local', password: 'Andres2026',
    fullName: 'Andrés Felipe Mosquera', info: 'Profesor de música en Alameda. Cambio instrumentos y accesorios que ya no uso por libros o equipos de audio.',
    verificationStatus: VerificationStatus.VERIFIED, role: [ValidRoles.USER],
  },
] as const;

/**
 * Productos de prueba, repartidos entre los usuarios y los barrios de Cali.
 * Las fotos son rutas del catálogo de la web (`/images/products/*.jpg`).
 */
export const seedProducts = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sellerId: seedUsers[2].id,
    title: 'Bicicleta urbana restaurada',
    description: 'Bicicleta de ruta de marco blanco, sillín café y manubrio curvo. Frenos revisados en octubre y llantas en buen estado. Tiene marcas pequeñas en el marco. La vendo porque ahora voy al trabajo caminando. Se puede revisar en Granada.',
    photoUrl: '/images/products/bicicleta.jpg',
    price: 380000,
    acceptsBarter: true,
    category: 'deportes',
    condition: ProductCondition.USED,
    status: ProductStatus.AVAILABLE,
    location: { lat: 3.4516, lng: -76.532 },
    neighborhoodId: 'granada',
    estimatedWeightKg: 12,
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    sellerId: seedUsers[2].id,
    title: 'Set de libros de programacion',
    photoUrl: '/images/products/libros.jpg',
    description:
      'Coleccion introductoria de JavaScript, redes y bases de datos.',
    price: 0,
    acceptsBarter: true,
    category: 'libros',
    condition: ProductCondition.USED,
    status: ProductStatus.SOLD,
    location: { lat: 3.4567, lng: -76.5312 },
    neighborhoodId: 'granada',
    estimatedWeightKg: 5,
  },
  {
    id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    sellerId: seedUsers[3].id,
    title: 'Silla de comedor tapizada en gris',
    description: 'Silla con patas de madera y asiento tapizado en gris. Mide 84 cm de alto; asiento de 46 cm. No se tambalea y la tela no tiene rotos. La vendo por cambio de comedor. Recoger en San Fernando; no incluye transporte.',
    photoUrl: '/images/products/silla.jpg',
    price: 125000,
    acceptsBarter: false,
    category: 'hogar',
    condition: ProductCondition.LIKE_NEW,
    status: ProductStatus.AVAILABLE,
    location: { lat: 3.4335, lng: -76.5441 },
    neighborhoodId: 'san-fernando',
    estimatedWeightKg: 9,
  },
  {
    // Producto de Camilo para la demo con María (HU-15, HU-16 y HU-17).
    id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    sellerId: seedUsers[6].id,
    title: 'Escritorio blanco con caballetes, 120 × 60 cm',
    photoUrl: '/images/products/escritorio.jpg',
    description:
      'Escritorio blanco con base de caballetes, de 120 × 60 cm. Tiene marcas leves en el borde del tablero, pero está firme. Se entrega desarmado en El Ingenio. Solo se vende el escritorio: no incluye computador, silla ni accesorios.',
    price: 180000,
    acceptsBarter: true,
    category: 'hogar',
    condition: ProductCondition.USED,
    status: ProductStatus.AVAILABLE,
    location: { lat: 3.3897, lng: -76.5318 },
    neighborhoodId: 'el-ingenio',
    estimatedWeightKg: 18,
  },
  {
    // Segundo producto de Camilo para repetir la demo o mostrar la cancelación.
    id: 'abababab-abab-4bab-8bab-abababababab',
    sellerId: seedUsers[6].id,
    title: 'Lámpara de lectura negra con pantalla metálica',
    description: 'Lámpara negra con cabezal orientable y pantalla metálica. Enciende sin parpadear; incluye bombillo LED cálido. Tiene un rayón pequeño en la base. Ideal junto al escritorio. Entrego en El Ingenio al final de la tarde.',
    photoUrl: '/images/products/lampara.jpg',
    price: 65000,
    acceptsBarter: false,
    category: 'hogar',
    condition: ProductCondition.LIKE_NEW,
    status: ProductStatus.AVAILABLE,
    location: { lat: 3.3901, lng: -76.5302 },
    neighborhoodId: 'el-ingenio',
    estimatedWeightKg: 4,
  },
  {
    id: 'a1000000-0000-4000-8000-000000000001', sellerId: seedUsers[7].id,
    title: 'Audífonos de diadema con cable y estuche', photoUrl: '/images/products/audifonos.jpg',
    description: 'Audífonos negros con conexión de 3,5 mm. Ambos lados funcionan bien y las almohadillas no están peladas. Los usé durante dos semestres para estudiar. Incluyo estuche de tela; no tienen Bluetooth. Puedes probarlos al recogerlos en Ciudad Jardín.',
    price: 85000, acceptsBarter: false, category: 'tecnologia', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.3612, lng: -76.5303 }, neighborhoodId: 'ciudad-jardin', estimatedWeightKg: 0.3,
    createdAt: new Date('2026-11-06T16:30:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000002', sellerId: seedUsers[8].id,
    title: 'Cámara Canon con lente de kit y batería', photoUrl: '/images/products/camara.jpg',
    description: 'Cámara réflex Canon para empezar en fotografía. Incluye lente 18–55 mm, una batería, cargador y correa. Pantalla sin rayones profundos; marcas normales de uso en la base. No incluyo memoria SD. Se prueba encendida antes de entregar en La Flora.',
    price: 780000, acceptsBarter: true, category: 'tecnologia', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4873, lng: -76.5234 }, neighborhoodId: 'la-flora', estimatedWeightKg: 0.9,
    createdAt: new Date('2026-11-06T10:15:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000003', sellerId: seedUsers[7].id,
    title: 'Tenis Nike rojos, talla 38', photoUrl: '/images/products/tenis.jpg',
    description: 'Tenis deportivos rojos talla 38, plantilla de 24 cm. Los usé unas seis veces; la suela tiene desgaste leve en el talón. Se entregan lavados y sin caja original. Los vendo porque me quedan ajustados. Entrego en Ciudad Jardín los fines de semana.',
    price: 135000, acceptsBarter: false, category: 'ropa', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.3612, lng: -76.5303 }, neighborhoodId: 'ciudad-jardin', estimatedWeightKg: 0.7,
    createdAt: new Date('2026-11-05T18:20:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000004', sellerId: seedUsers[9].id,
    title: 'Palita de jardinería para macetas', photoUrl: '/images/products/plantas.jpg',
    description: 'Palita metálica verde para trasplantar plantas de balcón. Mide 28 cm y tiene pintura desgastada por el uso, sin óxido ni partes flojas. La regalo porque me mudé. Solo recogida en El Peñón; las plantas de la fotografía no están incluidas.',
    price: 0, acceptsBarter: false, category: 'hogar', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4497, lng: -76.5423 }, neighborhoodId: 'el-penon', estimatedWeightKg: 0.2,
    createdAt: new Date('2026-11-05T15:40:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000005', sellerId: seedUsers[10].id,
    title: 'Guitarra acústica para aprender, con funda', photoUrl: '/images/products/guitarra.jpg',
    description: 'Guitarra acústica de tamaño completo, acabado natural y cuerdas metálicas. Afinadores en buen estado y cuerdas cambiadas hace un mes. Tiene una marca superficial al costado que no afecta el sonido. Incluye funda sencilla. La puedes probar en Alameda.',
    price: 240000, acceptsBarter: true, category: 'otros', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4417, lng: -76.5357 }, neighborhoodId: 'alameda', estimatedWeightKg: 2.1,
    createdAt: new Date('2026-11-05T09:00:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000006', sellerId: seedUsers[8].id,
    title: 'Morral azul para portátil de 15 pulgadas', photoUrl: '/images/products/morral.jpg',
    description: 'Morral azul oscuro con compartimento acolchado para portátil de hasta 15 pulgadas. Cremalleras y correas completas, sin rotos. Lo usé dos meses y luego compré uno más pequeño. Se entrega limpio. Puedo encontrarme en La Flora o Versalles.',
    price: 70000, acceptsBarter: true, category: 'ropa', condition: ProductCondition.LIKE_NEW, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4613, lng: -76.5298 }, neighborhoodId: 'versalles', estimatedWeightKg: 0.6,
    createdAt: new Date('2026-11-04T19:10:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000007', sellerId: seedUsers[8].id,
    title: 'iMac de 21,5 pulgadas para tareas de oficina', photoUrl: '/images/products/monitor.jpg',
    description: 'iMac 2015 de 21,5 pulgadas, 8 GB de RAM y disco de 1 TB. Funciona para ofimática y navegación; el arranque es lento por el disco mecánico. Incluye teclado, ratón y cable de corriente. No es adecuado para juegos recientes. Se entrega restaurado y se prueba en La Flora.',
    price: 850000, acceptsBarter: false, category: 'tecnologia', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4873, lng: -76.5234 }, neighborhoodId: 'la-flora', estimatedWeightKg: 5.7,
    createdAt: new Date('2026-11-04T14:25:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000008', sellerId: seedUsers[5].id,
    title: 'Sofá verde de tres puestos, 1,90 m', photoUrl: '/images/products/sofa.jpg',
    description: 'Sofá verde de tres puestos con patas de madera. Mide 1,90 m de ancho por 82 cm de fondo. Espuma firme y tapizado sin rotos; tiene una mancha tenue en un cojín. Lo vendo por mudanza. Recoger en San Fernando, segundo piso con escaleras. El transporte corre por cuenta del comprador.',
    price: 480000, acceptsBarter: false, category: 'muebles', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4335, lng: -76.5441 }, neighborhoodId: 'san-fernando', estimatedWeightKg: 32,
    createdAt: new Date('2026-11-03T17:00:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000009', sellerId: seedUsers[9].id,
    title: 'Lote de novelas y cuentos para intercambiar', photoUrl: '/images/products/libros.jpg',
    description: 'Seis libros de narrativa en español, de distintas editoriales. Hojas completas, algunas amarillentas; dos tienen el nombre del dueño anterior en la primera página. No son ediciones de colección. Cambio el lote por dos libros que no haya leído o vendo todo junto por $45.000.',
    price: 45000, acceptsBarter: true, category: 'libros', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4472, lng: -76.5393 }, neighborhoodId: 'san-antonio', estimatedWeightKg: 2.3,
    createdAt: new Date('2026-11-03T11:30:00-05:00'),
  },
  {
    id: 'a1000000-0000-4000-8000-000000000010', sellerId: seedUsers[10].id,
    title: 'Audífonos de estudio cerrados para practicar', photoUrl: '/images/products/audifonos.jpg',
    description: 'Audífonos cerrados con cable, útiles para practicar teclado o grabar voz en casa. Conector de 3,5 mm con adaptador de 6,3 mm incluido. Tienen marcas de uso y el cable no es desmontable. Prefiero cambiar por un soporte de teclado; también los vendo. Entrego en Alameda.',
    price: 110000, acceptsBarter: true, category: 'tecnologia', condition: ProductCondition.USED, status: ProductStatus.AVAILABLE,
    location: { lat: 3.4417, lng: -76.5357 }, neighborhoodId: 'alameda', estimatedWeightKg: 0.35,
    createdAt: new Date('2026-11-02T16:00:00-05:00'),
  },
] as const;

/**
 * Transacciones de prueba. La primera es la de Trendy REST: María compró el
 * set de libros de Ana (producto `bbbbbbbb-…`, ya SOLD). El seed solo las
 * inserta si no existen, para no deshacer los cambios hechos en la demo.
 */
export const seedTransactions = [
  {
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    productId: seedProducts[1].id,
    buyerId: seedUsers[5].id,
    sellerId: seedProducts[1].sellerId,
    status: TransactionStatus.COMPLETED,
    message: 'Hola Ana, me interesan los libros. ¿Nos vemos en el parque?',
    meetingPoint: { lat: 3.4572, lng: -76.5318 },
    meetingAt: new Date('2026-11-08T10:00:00-05:00'),
    agreedAt: new Date('2026-11-06T18:00:00-05:00'),
    sellerConfirmedAt: new Date('2026-11-08T10:30:00-05:00'),
    buyerConfirmedAt: new Date('2026-11-08T10:30:00-05:00'),
  },
] as const;

/** Reseñas de la transacción completada, una de cada participante. */
export const seedReviews = [
  {
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    transactionId: seedTransactions[0].id,
    reviewerId: seedTransactions[0].buyerId,
    targetUserId: seedTransactions[0].sellerId,
    rating: 5,
    comment: 'Los libros estaban como en las fotos y Ana fue muy puntual.',
  },
  {
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2',
    transactionId: seedTransactions[0].id,
    reviewerId: seedTransactions[0].sellerId,
    targetUserId: seedTransactions[0].buyerId,
    rating: 4,
    comment: 'Compradora amable; llegó diez minutos tarde.',
  },
] as const;
