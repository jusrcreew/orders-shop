const create = require('./create');
const read = require('./read');
const remove = require('./delete');
const update = require('./update');
const admin = require('./admin');
const register = require('./register');

module.exports = (app, db) => {
  admin(app, db);
  register(app, db);
  create(app, db);
  read(app, db);
  remove(app, db);
  update(app, db);
};
