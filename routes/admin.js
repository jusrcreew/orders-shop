const { prefersHtml } = require('../core/http');
const renderLogin = require('../views/login');

const { parseUser, validateUser } = require('../core/validate');

const publicRoute = { public: true };

module.exports = (app) => {
  app.get('/admin/login', { config: publicRoute }, async (request, reply) => {
    if (request.shop.isAdmin()) {
      return reply.redirect('/orders', 302);
    }
    return reply.type('text/html; charset=utf-8').send(renderLogin());
  });

  app.post('/admin/login', { config: publicRoute }, async (request, reply) => {
    const token = await request.shop.logIn();
    if (!token) {
      if (prefersHtml(request)) {
        return reply
          .code(401)
          .type('text/html; charset=utf-8')
          .send(renderLogin('Неверный логин или пароль'));
      }
      return reply.code(401).send({ message: 'Invalid login or password' });
    }
    if (prefersHtml(request)) {
      return reply.redirect('/orders', 302);
    }
    const user = await request.shop.userGet(request.shop.session);
    return reply.send({ message: 'Logged in successfully', token, user });
  });

  app.post('/admin/logout', { config: publicRoute }, async (request, reply) => {
    request.shop.logOut();
    if (prefersHtml(request)) {
      return reply.redirect('/admin/login', 302);
    }
    return reply.send({ message: 'Logged out successfully' });
  });

  app.get('/admin/logout', { config: publicRoute }, async (request, reply) => {
    request.shop.logOut();
    return reply.redirect('/admin/login', 302);
  });

  app.post('/admin/save_user', { config: publicRoute }, async (request, reply) => {
    const shop = request.shop;

    const hasUsers = (await shop.userCount()) > 0;
    if (hasUsers && !shop.isAdmin()) {
      return reply.code(401).send({ message: 'Unauthorized' });
    }

    const data = parseUser(request.body);
    const problem = validateUser(data);
    if (problem) {
      return reply.code(400).send({ message: problem });
    }

    const user = await shop.userAdd(data);
    if (!user) {
      return reply.code(409).send({ message: 'User already exists' });
    }
    return reply.code(201).send({ message: 'Admin created successfully', user });
  });
};
