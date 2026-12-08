class User {
  constructor({
    id = null,
    login = '',
    password = '',
    email = '',
    created = new Date()
  } = {}) {
    this.id = id;
    this.login = login;
    this.password = password;
    this.email = email;
    this.created = created;
  }

  static fromDocument(document) {
    if (!document) {
      return null;
    }
    return new User({
      id: String(document._id),
      login: document.login,
      password: document.password,
      email: document.email,
      created: document.created
    });
  }

  toJSON() {
    return {
      id: this.id,
      login: this.login,
      email: this.email,
      created: this.created
    };
  }
}

module.exports = User;
