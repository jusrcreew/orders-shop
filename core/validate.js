const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

exports.parseUser = (body) => {
  const source = body && typeof body === 'object' ? body : {};
  return {
    login: typeof source.login === 'string' ? source.login.trim() : '',
    password: typeof source.password === 'string' ? source.password : '',
    email: typeof source.email === 'string' ? source.email.trim().toLowerCase() : ''
  };
};

exports.validateUser = ({ login, password, email }) => {
  if (!login) {
    return 'Login is required';
  }
  if (password.length < MIN_PASSWORD) {
    return `Password must be at least ${MIN_PASSWORD} characters`;
  }
  if (email && !EMAIL.test(email)) {
    return 'Invalid email';
  }
  return null;
};
