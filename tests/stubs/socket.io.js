// socket.io de mentira: guarda tudo o que o servidor emite, para o teste conferir.
export const LOG = [];
export const CONTA = {};          // { room|to, evento, dados }
export const ESTADO = { io: null };
class SocketFalso {
  constructor(io, id) {
    this.io = io; this.id = id; this.data = {}; this.handlers = {}; this.rooms = new Set(); this.recebidos = [];
  }
  on(ev, fn) { this.handlers[ev] = fn; }
  emit(ev, dados) { this.recebidos.push({ ev, dados }); LOG.push({ to: this.id, ev, dados }); CONTA[ev] = (CONTA[ev] || 0) + 1; }
  join(r) { this.rooms.add(r); }
  leave(r) { this.rooms.delete(r); }
  to(r) { return { emit: (ev, dados) => (LOG.push({ room: r, de: this.id, ev, dados }), CONTA[ev] = (CONTA[ev] || 0) + 1) }; }
  // helper do teste: dispara um evento como se viesse do cliente
  receber(ev, dados) { if (!this.handlers[ev]) throw new Error("sem handler: " + ev); return this.handlers[ev](dados); }
}
export class Server {
  constructor() {
    this.conexoes = null; this.mapa = new Map();
    this.sockets = { sockets: this.mapa };
    ESTADO.io = this;
  }
  on(ev, fn) { if (ev === "connection") this.conexoes = fn; }
  to(r) { return { emit: (ev, dados) => (LOG.push({ room: r, ev, dados }), CONTA[ev] = (CONTA[ev] || 0) + 1) }; }
  emit(ev, dados) { LOG.push({ todos: true, ev, dados }); CONTA[ev] = (CONTA[ev] || 0) + 1; }
  conectar(id) { const s = new SocketFalso(this, id); this.mapa.set(id, s); this.conexoes(s); return s; }
}
export { SocketFalso };
