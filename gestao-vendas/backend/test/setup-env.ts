// Testes unitários e de contrato HTTP não abrem conexão com o banco (Prisma é simulado),
// mas a validação do ambiente exige DATABASE_URL.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://simulado:simulado@localhost:5432/simulado';
