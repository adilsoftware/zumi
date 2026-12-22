// socket.io de mentira: guarda tudo o que o servidor emite, para o teste conferir.
export const LOG = [];
export const CONTA = {};          // { room|to, evento, dados }
export const ESTADO = { io: null };
function clonarSnapshotSeNecessario(dados) {
  if (!dados || typeof dados !== "object") return dados;
  if (Array.isArray(dados.zombies) && Array.isArray(dados.animals)) {
    return {
      zombies: dados.zombies.slice(),
      wolves: (dados.wolves || []).slice(),
      jaguars: (dados.jaguars || []).slice(),
      animals: dados.animals.slice(),
      pocoes: (dados.pocoes || []).slice()
    };
  }
  return dados;
}

class SocketFalso {
  constructor(io, id) {
    this.io = io; this.id = id; this.data = {};
    this.handlers = Object.create(null);
    this.middlewares = [];
    this.rooms = new Set();
    this.recebidos = [];
    this.disconnected = false;
    this.handshake = { headers: {}, address: "127.0.0.1" };
  }
  on(ev, fn) {
    (this.handlers[ev] ||= []).push({ fn, once: false });
    return this;
  }
  once(ev, fn) {
    (this.handlers[ev] ||= []).push({ fn, once: true });
    return this;
  }
  off(ev, fn) {
    if (!ev) { this.handlers = Object.create(null); return this; }
    if (!fn) { delete this.handlers[ev]; return this; }
    if (this.handlers[ev]) this.handlers[ev] = this.handlers[ev].filter(h => h.fn !== fn);
    return this;
  }
  use(fn) {
    this.middlewares.push(fn);
    return this;
  }
  emit(ev, dados) {
    const payload = clonarSnapshotSeNecessario(dados);
    this.recebidos.push({ ev, dados: payload });
    LOG.push({ to: this.id, ev, dados: payload });
    CONTA[ev] = (CONTA[ev] || 0) + 1;
  }
  join(r) { this.rooms.add(r); }
  leave(r) { this.rooms.delete(r); }
  to(r) {
    const enviar = (ev, dados) => {
      const payload = clonarSnapshotSeNecessario(dados);
      LOG.push({ room: r, de: this.id, ev, dados: payload });
      CONTA[ev] = (CONTA[ev] || 0) + 1;
    };
    return { emit: enviar, volatile: { emit: enviar } };
  }
  disconnect() {
    if (this.disconnected) return this;
    this.disconnected = true;
    this.io.mapa.delete(this.id);
    this._disparar("disconnect");
    return this;
  }
  _disparar(ev, dados) {
    const lista = this.handlers[ev];
    if (!lista || lista.length === 0) return;
    const copia = lista.slice();
    this.handlers[ev] = lista.filter(h => !h.once);
    let ret;
    for (let i = 0; i < copia.length; i++) ret = copia[i].fn(dados);
    return ret;
  }
  // helper do teste: dispara um evento como se viesse do cliente (respeitando middlewares socket.use)
  receber(ev, dados) {
    if (ev === "disconnect") {
      this.disconnected = true;
      this.io.mapa.delete(this.id);
      return this._disparar("disconnect", dados);
    }
    const lista = this.handlers[ev];
    if (!lista || lista.length === 0) throw new Error("sem handler: " + ev);
    const pkt = [ev, dados];
    let permitido = true;
    for (let i = 0; i < this.middlewares.length; i++) {
      let avancou = false;
      this.middlewares[i](pkt, () => { avancou = true; });
      if (!avancou) { permitido = false; break; }
    }
    if (!permitido) return undefined;
    return this._disparar(pkt[0], pkt[1]);
  }
}
export class Server {
  constructor() {
    this.conexoes = null; this.mapa = new Map();
    this.sockets = { sockets: this.mapa };
    ESTADO.io = this;
  }
  on(ev, fn) { if (ev === "connection") this.conexoes = fn; }
  to(r) {
    const enviar = (ev, dados) => {
      const payload = clonarSnapshotSeNecessario(dados);
      LOG.push({ room: r, ev, dados: payload });
      CONTA[ev] = (CONTA[ev] || 0) + 1;
    };
    return { emit: enviar, volatile: { emit: enviar } };
  }
  emit(ev, dados) {
    const payload = clonarSnapshotSeNecessario(dados);
    LOG.push({ todos: true, ev, dados: payload });
    CONTA[ev] = (CONTA[ev] || 0) + 1;
  }
  conectar(id) { const s = new SocketFalso(this, id); this.mapa.set(id, s); this.conexoes(s); return s; }
}
export { SocketFalso };
