import { ValidRoles } from '../user/enums/valid-roles.enum';
import { VerificationStatus } from '../user/enums/verification-status';

/**
 * Usuarios de prueba. Incluye al menos un ADMIN (superadmin), un MODERATOR y
 * dos USER. Los datos de productos, transacciones y reseñas se agregan cuando
 * se porten sus módulos.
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
