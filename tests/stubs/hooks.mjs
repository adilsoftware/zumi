import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const aqui = path.dirname(fileURLToPath(import.meta.url));
const alvo = { "express": "express.js", "socket.io": "socket.io.js" };
export async function resolve(specifier, context, next) {
  if (alvo[specifier]) return { url: pathToFileURL(path.join(aqui, alvo[specifier])).href, shortCircuit: true };
  return next(specifier, context);
}
