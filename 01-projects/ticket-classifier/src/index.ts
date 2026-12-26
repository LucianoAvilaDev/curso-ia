import { classifyTicket } from "./classifier.js";
import { ticketClassifierPrompt } from "./prompts/ticket_classifier_v1.0.0.js";

const ticket =
  process.argv.slice(2).join(" ") ||
  "O sistema caiu e ninguém consegue acessar";

console.log(
  `Prompt: ${ticketClassifierPrompt.name}_v${ticketClassifierPrompt.version}`,
);
console.log(`Ticket: ${ticket}\n`);

const result = await classifyTicket(ticket);
console.log(result);
