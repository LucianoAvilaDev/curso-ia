import { db, initDb } from "./db.js";

async function main(): Promise<void> {
  await initDb();

  const terms = ["parseAndValidate", "safeParse", "validação"];

  for (const term of terms) {
    const { rows } = await db.query(
      `SELECT $1 AS term,
              to_tsvector('portuguese', $1)::text AS indexed_as,
              to_tsquery('portuguese', $2)::text AS queried_as`,
      [term, term.toLowerCase()],
    );

    console.log(rows[0]);
  }

  const { rows: chunks } = await db.query(
    `SELECT title, search_vector::text AS lexemes
     FROM chunks
     ORDER BY chunk_index`,
  );

  for (const chunk of chunks as any) {
    console.log(`\n--- ${chunk.title}`);
    console.log(chunk.lexemes);
  }

  await db.close();
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
