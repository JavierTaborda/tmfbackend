import { isBuyerRole } from './auth.types.js';

describe('isBuyerRole', () => {
  it.each(['NIVEL_2_MINORISTA', 'NIVEL_1_MAYORISTA', 'NIVEL_0_FABRICANTE'])(
    'acepta el nivel de comprador %s',
    (role) => {
      expect(isBuyerRole(role)).toBe(true);
    },
  );

  it.each(['GUEST', 'ADMIN', '', undefined, null, 1, {}])(
    'rechaza roles y valores no permitidos: %j',
    (role) => {
      expect(isBuyerRole(role)).toBe(false);
    },
  );
});
