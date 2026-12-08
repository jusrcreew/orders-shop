const { prefersHtml } = require('./http');

module.exports = async (request, reply) => {
  if (request.shop && request.shop.isAdmin()) {
    return;
  }
  if (prefersHtml(request)) {
    return reply.redirect('/admin/login', 302);
  }
  return reply.code(401).send({ message: 'Unauthorized' });
};
