// Faz "express" e "socket.io" apontarem para versões de mentira SÓ nos testes (o jogo real não é afetado).
import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
