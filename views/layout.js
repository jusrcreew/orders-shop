module.exports = (title, body) => `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f7;
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    color: #1f2430;
  }
  main {
    width: 100%;
    max-width: 360px;
    padding: 32px;
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 12px 32px rgba(31, 36, 48, 0.12);
  }
  h1 { margin: 0 0 24px; font-size: 22px; }
  label { display: block; margin-bottom: 16px; font-size: 14px; font-weight: 600; }
  input {
    display: block;
    width: 100%;
    margin-top: 6px;
    padding: 10px 12px;
    font: inherit;
    border: 1px solid #d3d7e0;
    border-radius: 8px;
  }
  input:focus { outline: 2px solid #4c6ef5; outline-offset: 1px; border-color: #4c6ef5; }
  button {
    width: 100%;
    padding: 12px;
    font: inherit;
    font-weight: 600;
    color: #ffffff;
    background: #4c6ef5;
    border: 0;
    border-radius: 8px;
    cursor: pointer;
  }
  button:hover { background: #3b5bdb; }
  .error {
    margin: 0 0 16px;
    padding: 10px 12px;
    font-size: 14px;
    color: #c92a2a;
    background: #fff5f5;
    border-radius: 8px;
  }
  .alt { margin: 16px 0 0; font-size: 14px; text-align: center; }
  .alt a { color: #4c6ef5; text-decoration: none; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;
