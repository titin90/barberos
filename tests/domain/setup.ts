// Sin base de datos a propósito: si la lógica pura arrastra Postgres, los tests fallan.
delete process.env.DATABASE_URL;
