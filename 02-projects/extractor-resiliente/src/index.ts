import "dotenv/config";
import { extract } from "./extractor.js";

const texto =
  "Oi, sou a Maria Silva da TechCorp, quero comprar o plano anual. " +
  "Meu email é MARIA@techcorp.com.br e meu celular é (11) 98765-4321";

const result = await extract(texto);
console.log("\nResultado:", JSON.stringify(result, null, 2));
