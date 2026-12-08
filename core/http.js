exports.prefersHtml = (request) => {
  const accept = String((request.headers && request.headers.accept) || '');
  return accept.includes('text/html');
};

exports.escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
