const { escapeHtml } = require('../core/http');
const layout = require('./layout');

module.exports = (message = '', values = {}) => {
  const error = message ? `<p class="error">${escapeHtml(message)}</p>` : '';
  const login = escapeHtml(values.login || '');
  const email = escapeHtml(values.email || '');
  return layout('Регистрация', `  <h1>Регистрация</h1>
  ${error}
  <form method="post" action="/register">
    <label>Логин
      <input name="login" value="${login}" autocomplete="username" required>
    </label>
    <label>Email
      <input name="email" type="email" value="${email}" autocomplete="email">
    </label>
    <label>Пароль
      <input name="password" type="password" minlength="6" autocomplete="new-password" required>
    </label>
    <button type="submit">Зарегистрироваться</button>
  </form>
  <p class="alt">Уже есть аккаунт? <a href="/admin/login">Войти</a></p>`);
};
