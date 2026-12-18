process.env['NODE_ENV'] ??= 'test';
process.env['PORT'] ??= '3000';
process.env['DATABASE_URL'] ??=
  'postgresql://postgres:postgres@localhost:5432/shaadisync?schema=public';
process.env['CORS_ORIGIN'] ??= 'http://localhost:5173';
