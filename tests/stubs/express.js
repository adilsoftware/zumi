function express() {
  const app = function (req, res) {};
  app.use = () => app;
  app.disable = () => app;
  app.set = () => app;
  app.get = (path, fn) => { (app._gets ||= {})[path] = fn; return app; };
  return app;
}
express.static = () => (req, res, next) => next && next();
export default express;
