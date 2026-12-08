const Fastify = require('fastify');
const cookie = require('@fastify/cookie');
const formbody = require('@fastify/formbody');
const Eshop = require('./core/Eshop');
const init = require('./core/init');

function build(options = {}) {
  const db = options.db || require('./db');
  const app = Fastify({
    logger: options.logger === undefined ? true : options.logger
  });

  app.register(cookie);
  app.register(formbody);
  app.decorateRequest('shop', null);

  app.addHook('onRequest', async (request, reply) => {
    request.shop = new Eshop(db, { request, reply });
  });

  app.addHook('preHandler', async (request, reply) => {
    const config = (request.routeOptions && request.routeOptions.config) || {};
    if (config.public) {
      return;
    }
    return init(request, reply);
  });

  require('./routes')(app, db);

  return app;
}

if (require.main === module) {
  const app = build();
  app.listen({ port: Number(process.env.PORT) || 3000, host: '0.0.0.0' }, (err) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
  });
}

module.exports = build;
