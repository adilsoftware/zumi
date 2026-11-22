function express() {
  const app = function (req, res) {};
  app.use = () => {};
  app.get = (path, fn) => { (app._gets ||= {})[path] = fn; };
  return app;
}
express.static = () => (req, res, next) => next && next();
export default express;
