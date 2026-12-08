process.env.MONGO_URL = process.env.MONGO_URL_TEST || 'mongodb://127.0.0.1:27017/orders_test';
process.env.JWT_SECRET = 'test-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const build = require('../app');
const Eshop = require('../core/Eshop');
const User = require('../models/User');

const db = require('../db');
const app = build({ logger: false });

const ADMIN = { login: 'admin', password: 'secret123', email: 'admin@example.com' };

let token = '';
let cookie = '';

test.before(async () => {
  await mongoose.connection.asPromise();
  await mongoose.connection.dropDatabase();
});

test.after(async () => {
  await app.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('User class exposes id, login, password, email and created', () => {
  const user = new User({ login: 'ivan', password: 'qwerty', email: 'ivan@example.com' });
  assert.equal(user.id, null);
  assert.equal(user.login, 'ivan');
  assert.equal(user.password, 'qwerty');
  assert.equal(user.email, 'ivan@example.com');
  assert.ok(user.created instanceof Date);
  assert.deepEqual(Object.keys(user.toJSON()), ['id', 'login', 'email', 'created']);
});

test('createHash returns a salted hash and compareHash validates it', () => {
  const shop = new Eshop(db);
  const first = shop.createHash('qwerty');
  const second = shop.createHash('qwerty');

  assert.notEqual(first, second);
  assert.match(first, /^[a-f\d]{32}\$[a-f\d]{128}$/);
  assert.equal(shop.compareHash('qwerty', first), true);
  assert.equal(shop.compareHash('wrong', first), false);
  assert.equal(shop.compareHash('qwerty', 'broken'), false);
});

test('protected route rejects anonymous json request with 401', async () => {
  const response = await app.inject({ method: 'GET', url: '/orders' });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().message, 'Unauthorized');
});

test('protected route redirects anonymous browser to the login page', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/orders',
    headers: { accept: 'text/html,application/xhtml+xml' }
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.location, '/admin/login');
});

test('login page renders an html form', async () => {
  const response = await app.inject({ method: 'GET', url: '/admin/login' });

  assert.equal(response.statusCode, 200);
  assert.match(response.headers['content-type'], /text\/html/);
  assert.match(response.body, /<form method="post" action="\/admin\/login">/);
  assert.match(response.body, /name="login"/);
  assert.match(response.body, /name="password"/);
});

test('first admin can be created without authentication', async () => {
  const response = await app.inject({ method: 'POST', url: '/admin/save_user', payload: ADMIN });

  assert.equal(response.statusCode, 201);
  const body = response.json();
  assert.equal(body.message, 'Admin created successfully');
  assert.equal(body.user.login, ADMIN.login);
  assert.equal(body.user.email, ADMIN.email);
  assert.equal(body.user.password, undefined);
});

test('admin creation is rejected once a user exists', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    payload: { login: 'hacker', password: 'secret123' }
  });

  assert.equal(response.statusCode, 401);
});

test('save_user validates input', async () => {
  const login = await app.inject({ method: 'POST', url: '/admin/login', payload: ADMIN });
  const auth = { cookies: { token: login.cookies[0].value } };

  const short = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    ...auth,
    payload: { login: 'bob', password: '123' }
  });
  const noLogin = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    ...auth,
    payload: { password: 'secret123' }
  });

  assert.equal(short.statusCode, 400);
  assert.equal(short.json().message, 'Password must be at least 6 characters');
  assert.equal(noLogin.statusCode, 400);
  assert.equal(noLogin.json().message, 'Login is required');
});

test('login rejects a wrong password', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: ADMIN.login, password: 'wrong-password' }
  });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().message, 'Invalid login or password');
});

test('login rejects an unknown user', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: 'ghost', password: 'secret123' }
  });

  assert.equal(response.statusCode, 401);
});

test('login returns a jwt and sets the token cookie', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: ADMIN.login, password: ADMIN.password }
  });

  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.message, 'Logged in successfully');
  assert.equal(body.user.login, ADMIN.login);
  assert.equal(body.user.password, undefined);
  assert.ok(body.token.split('.').length === 3);

  cookie = response.cookies[0];
  token = body.token;
  assert.equal(cookie.name, 'token');
  assert.equal(cookie.httpOnly, true);
});

test('login form submission redirects back into the app', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
    payload: `login=${ADMIN.login}&password=${ADMIN.password}`
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.location, '/orders');
});

test('authenticated request passes through with the cookie', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/orders',
    cookies: { token: cookie.value }
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().count, 0);
});

test('authenticated request passes through with a bearer token', async () => {
  const created = await app.inject({
    method: 'POST',
    url: '/order',
    headers: { authorization: `Bearer ${token}` },
    payload: { name: 'First order' }
  });
  const list = await app.inject({
    method: 'GET',
    url: '/orders',
    headers: { authorization: `Bearer ${token}` }
  });

  assert.equal(created.statusCode, 201);
  assert.equal(list.json().count, 1);
});

test('a tampered token is rejected', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/orders',
    headers: { authorization: `Bearer ${token}x` }
  });

  assert.equal(response.statusCode, 401);
});

test('a logged in admin can create more users', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    cookies: { token: cookie.value },
    payload: { login: 'manager', password: 'secret123', email: 'manager@example.com' }
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.json().user.login, 'manager');
});

test('duplicate login is rejected', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    cookies: { token: cookie.value },
    payload: { login: ADMIN.login, password: 'secret123' }
  });

  assert.equal(response.statusCode, 409);
});

test('invalid email is rejected', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/save_user',
    cookies: { token: cookie.value },
    payload: { login: 'bad-mail', password: 'secret123', email: 'not-an-email' }
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().message, 'Invalid email');
});

test('logout clears the cookie', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/logout',
    cookies: { token: cookie.value }
  });

  assert.equal(response.statusCode, 200);
  const cleared = response.cookies[0];
  assert.equal(cleared.name, 'token');
  assert.equal(cleared.value, '');
});

test('Eshop stores hashed passwords and finds users', async () => {
  const shop = new Eshop(db);

  const created = await shop.userAdd({ login: 'direct', password: 'hidden-pass', email: 'direct@example.com' });
  assert.equal(created.login, 'direct');

  const found = await shop.userGet({ login: 'direct' });
  assert.equal(found.id, created.id);
  assert.notEqual(found.password, 'hidden-pass');
  assert.match(found.password, /^[a-f\d]{32}\$[a-f\d]{128}$/);

  assert.equal(await shop.userCheck({ login: 'direct' }), true);
  assert.equal(await shop.userCheck({ login: 'nobody' }), false);
  assert.equal(await shop.userAdd({ login: 'direct', password: 'hidden-pass' }), null);
  assert.ok((await shop.userCount()) >= 3);
});

test('Eshop userGet accepts a user id', async () => {
  const shop = new Eshop(db);
  const found = await shop.userGet({ login: 'direct' });
  const byId = await shop.userGet({ id: found.id });

  assert.equal(byId.login, 'direct');
  assert.equal(await shop.userGet({ id: 'not-an-object-id' }), null);
});

test('Eshop isAdmin reads the logged in session', async () => {
  const anonymous = new Eshop(db, { request: { headers: {}, cookies: {} } });
  const authorized = new Eshop(db, { request: { headers: { authorization: `Bearer ${token}` }, cookies: {} } });

  assert.equal(anonymous.isAdmin(), false);
  assert.equal(authorized.isAdmin(), true);
  assert.equal(authorized.session.login, ADMIN.login);
});

test('register page renders an html form', async () => {
  const response = await app.inject({ method: 'GET', url: '/register' });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /<form method="post" action="\/register">/);
});

test('anyone can register and is logged in right away', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/register',
    payload: { login: 'newbie', password: 'secret123', email: 'newbie@example.com' }
  });

  assert.equal(response.statusCode, 201);
  const body = response.json();
  assert.equal(body.user.login, 'newbie');
  assert.equal(body.user.password, undefined);
  assert.equal(response.cookies[0].name, 'token');

  const orders = await app.inject({
    method: 'GET',
    url: '/orders',
    headers: { authorization: `Bearer ${body.token}` }
  });
  assert.equal(orders.statusCode, 200);
});

test('registered user can log in through the form', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
    payload: 'login=newbie&password=secret123'
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.location, '/orders');
});

test('register form submission redirects into the app', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/register',
    headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
    payload: 'login=formuser&password=secret123&email='
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.location, '/orders');
});

test('register rejects duplicates and invalid data', async () => {
  const duplicate = await app.inject({
    method: 'POST',
    url: '/register',
    payload: { login: 'newbie', password: 'secret123' }
  });
  const weak = await app.inject({
    method: 'POST',
    url: '/register',
    payload: { login: 'weak', password: '123' }
  });
  const html = await app.inject({
    method: 'POST',
    url: '/register',
    headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
    payload: 'login=newbie&password=secret123'
  });

  assert.equal(duplicate.statusCode, 409);
  assert.equal(weak.statusCode, 400);
  assert.equal(html.statusCode, 409);
  assert.match(html.body, /User already exists/);
});

test('user can log in with email in any letter case', async () => {
  const byEmail = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: 'newbie@example.com', password: 'secret123' }
  });
  const upper = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: 'NewBie@Example.COM', password: 'secret123' }
  });
  const wrong = await app.inject({
    method: 'POST',
    url: '/admin/login',
    payload: { login: 'newbie@example.com', password: 'bad-password' }
  });

  assert.equal(byEmail.statusCode, 200);
  assert.equal(byEmail.json().user.login, 'newbie');
  assert.equal(upper.statusCode, 200);
  assert.equal(wrong.statusCode, 401);
});

test('email is stored in lower case and must be unique', async () => {
  const created = await app.inject({
    method: 'POST',
    url: '/register',
    payload: { login: 'mixed', password: 'secret123', email: 'Mixed.Case@Example.com' }
  });
  const duplicate = await app.inject({
    method: 'POST',
    url: '/register',
    payload: { login: 'other', password: 'secret123', email: 'mixed.case@example.com' }
  });

  assert.equal(created.statusCode, 201);
  assert.equal(created.json().user.email, 'mixed.case@example.com');
  assert.equal(duplicate.statusCode, 409);
});

test('login form submitted with an email redirects into the app', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/admin/login',
    headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' },
    payload: 'login=newbie%40example.com&password=secret123'
  });

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.location, '/orders');
});
