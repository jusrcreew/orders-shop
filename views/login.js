const { escapeHtml } = require('../core/http');
const layout = require('./layout');

module.exports = (message = '') => {
  const error = message ? `<p class="error">${escapeHtml(message)}</p>` : '';
  return layout('Вход', `  <h1>Вход</h1>
  ${error}
  <form method="post" action="/admin/login">
    <label>Логин или email
      <input name="login" type="text" autocomplete="username" required>
    </label>
    <label>Пароль
      <input name="password" type="password" autocomplete="current-password" required>
    </label>
    <button type="submit">Войти</button>
  </form>
  <p class="alt">Нет аккаунта? <a href="/register">Зарегистрироваться</a></p>`);
};
