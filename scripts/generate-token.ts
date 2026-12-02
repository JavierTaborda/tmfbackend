
import 'dotenv/config';
import { JwtService } from '@nestjs/jwt';

const secret = process.env.JWT_SECRET;

if (!secret) {
  throw new Error('Falta configurar JWT_SECRET en .env');
}

const jwtService = new JwtService({ secret });

const role = process.argv[2] ?? 'NIVEL_2_MINORISTA';
const buyerId = process.argv[3] ?? 'buyer-001';

const allowedRoles = [
  'NIVEL_2_MINORISTA',
  'NIVEL_1_MAYORISTA',
  'NIVEL_0_FABRICANTE',
];

if (!allowedRoles.includes(role)) {
  throw new Error('Nivel de comprador no válido');
}

const token = await jwtService.signAsync({
  sub: buyerId,
  role,
});

console.log('\nJWT generado:\n');
console.log(token);
