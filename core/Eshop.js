const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { User: UserModel } = require('../schema');
const User = require('../models/User');

const COOKIE_NAME = 'token';
const SECRET = process.env.JWT_SECRET || 'eshop-development-secret';
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';
const MAX_AGE = 7200;
const HASH_LENGTH = 64;
const OBJECT_ID = /^[a-f\d]{24}$/i;

class Eshop {
  constructor(db, context = {}) {
    this.db = db;
    this.request = context.request || null;
    this.reply = context.reply || null;
    this.session = null;
  }

  createHash(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(password ?? ''), salt, HASH_LENGTH).toString('hex');
    return `${salt}$${hash}`;
  }

  compareHash(password, stored) {
    const [salt, hash] = String(stored ?? '').split('$');
    if (!salt || !hash) {
      return false;
    }
    const expected = Buffer.from(hash, 'hex');
    const actual = crypto.scryptSync(String(password ?? ''), salt, HASH_LENGTH);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }

  criteria(user) {
    if (typeof user === 'string') {
      return { login: user };
    }
    if (!user) {
      return null;
    }
    if (user.id && OBJECT_ID.test(String(user.id))) {
      return { _id: user.id };
    }
    if (user.login) {
      return { login: user.login };
    }
    if (user.email) {
      return { email: user.email };
    }
    return null;
  }

  async userGet(user) {
    const criteria = this.criteria(user);
    if (!criteria) {
      return null;
    }
    const document = await UserModel.findOne(criteria).lean();
    return User.fromDocument(document);
  }

  async userFindByIdentity(identity) {
    const value = String(identity ?? '').trim();
    if (!value) {
      return null;
    }
    const document = await UserModel.findOne({
      $or: [{ login: value }, { email: value.toLowerCase() }]
    }).lean();
    return User.fromDocument(document);
  }

  async userCheck(user) {
    return (await this.userGet(user)) !== null;
  }

  async userAdd(user) {
    const candidate = user instanceof User ? user : new User(user);
    if (!candidate.login || !candidate.password) {
      throw new Error('Login and password are required');
    }
    const email = String(candidate.email || '').trim().toLowerCase();
    if (await this.userCheck({ login: candidate.login })) {
      return null;
    }
    if (email && (await this.userCheck({ email }))) {
      return null;
    }
    const document = await UserModel.create({
      login: candidate.login,
      password: this.createHash(candidate.password),
      email,
      created: candidate.created
    });
    return User.fromDocument(document.toObject());
  }

  async userCount() {
    return UserModel.countDocuments();
  }

  token() {
    if (!this.request) {
      return null;
    }
    const cookies = this.request.cookies || {};
    if (cookies[COOKIE_NAME]) {
      return cookies[COOKIE_NAME];
    }
    const header = String(this.request.headers.authorization || '');
    const [scheme, value] = header.split(' ');
    if (value && /^Bearer$/i.test(scheme)) {
      return value.trim();
    }
    return null;
  }

  verifyToken() {
    const token = this.token();
    if (!token) {
      return null;
    }
    try {
      const payload = jwt.verify(token, SECRET);
      return payload && payload.sub ? payload : null;
    } catch (error) {
      return null;
    }
  }

  isAdmin() {
    const session = this.verifyToken();
    this.session = session;
    return session !== null;
  }

  credentials(user) {
    if (user) {
      return user;
    }
    const body = this.request && this.request.body;
    return body && typeof body === 'object' ? body : null;
  }

  async logIn(user) {
    const source = this.credentials(user);
    if (!source || !source.login || !source.password) {
      return null;
    }
    const found = await this.userFindByIdentity(source.login);
    if (!found || !this.compareHash(source.password, found.password)) {
      return null;
    }
    const session = { sub: found.id, login: found.login };
    const token = jwt.sign(session, SECRET, { expiresIn: EXPIRES_IN });
    this.session = session;
    if (this.reply) {
      this.reply.setCookie(COOKIE_NAME, token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: MAX_AGE
      });
    }
    return token;
  }

  logOut() {
    this.session = null;
    if (this.reply) {
      this.reply.clearCookie(COOKIE_NAME, { path: '/' });
    }
    return true;
  }
}

module.exports = Eshop;
