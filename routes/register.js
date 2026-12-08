const { prefersHtml } = require('../core/http');
const { parseUser, validateUser } = require('../core/validate');
const renderRegister = require('../views/register');

const publicRoute = { public: true };

module.exports = (app) => {
  app.get('/register', { config: publicRoute }, async (request, reply) => {
    if (request.shop.isAdmin()) {
      return reply.redirect('/orders', 302);
    }
    return reply.type('text/html; charset=utf-8').send(renderRegister());
  });

  app.post('/register', { config: publicRoute }, async (request, reply) => {
    const data = parseUser(request.body);
    const html = prefersHtml(request);

    const fail = (code, message) => {
      if (html) {
        return reply
          .code(code)
          .type('text/html; charset=utf-8')
          .send(renderRegister(message, data));
      }
      return reply.code(code).send({ message });
    };

    const problem = validateUser(data);
    if (problem) {
      return fail(400, problem);
    }

    const user = await request.shop.userAdd(data);
    if (!user) {
      return fail(409, 'User already exists');
    }

    const token = await request.shop.logIn(data);
    if (html) {
      return reply.redirect('/orders', 302);
    }
    return reply.code(201).send({ message: 'Registered successfully', token, user });
  });
};
