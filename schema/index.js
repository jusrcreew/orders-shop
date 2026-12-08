const db = require('../db');

let orderSchema = new db.Schema({
  name: { type: String, required: true, trim: true },
  date: { type: Date, default: Date.now }
});

orderSchema.set('toJSON', {
  transform: (doc, ret) => ({
    id: ret._id.toString(),
    name: ret.name,
    date: ret.date
  })
});

let userSchema = new db.Schema({
  login: { type: String, required: true, trim: true, unique: true },
  password: { type: String, required: true },
  email: { type: String, trim: true, default: '' },
  created: { type: Date, default: Date.now }
});

userSchema.set('toJSON', {
  transform: (doc, ret) => ({
    id: ret._id.toString(),
    login: ret.login,
    email: ret.email,
    created: ret.created
  })
});

exports.Order = db.model('Order', orderSchema);
exports.User = db.model('User', userSchema);
