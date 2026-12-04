const test = require('node:test');
const assert = require('node:assert/strict');
const AuthController = require('../src/modules/auth/auth.controller');

test('logout expires only the selected HttpOnly role cookie', () => {
  for (const role of ['user', 'admin', 'gamezone']) {
    let clearedCookie;
    let expiredCookie;
    const response = {
      clearCookie(name, options) {
        clearedCookie = { name, options };
      },
      cookie(name, value, options) {
        expiredCookie = { name, value, options };
      },
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };

    AuthController.logout({ body: { role }, cookies: { [`${role}_token`]: 'session-token' } }, response);

    assert.equal(clearedCookie.name, `${role}_token`);
    assert.equal(clearedCookie.options.path, '/');
    assert.equal(clearedCookie.options.httpOnly, true);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.success, true);

    clearedCookie = null;
    AuthController.logout({ body: { role }, cookies: {} }, response);
    assert.equal(expiredCookie.name, `${role}_token`);
    assert.equal(expiredCookie.value, '');
    assert.equal(expiredCookie.options.maxAge, 0);
    assert.equal(expiredCookie.options.expires.getTime(), 0);
  }
});
