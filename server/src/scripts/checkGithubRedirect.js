// Hand-run check of the GitHub lookup's redirect rule: node src/scripts/checkGithubRedirect.js (from server/).
// Not imported by the app and not run by npm start or CI. Uses a stubbed fetch, so no network and no database.
import assert from 'node:assert/strict';
import { createIssueCache, lookupGithubIssue } from '../controllers/github.controller.js';
import { parseGithubUrl } from '../utils/githubUrl.js';

const parsed = parseGithubUrl('https://github.com/old-owner/old-repo/issues/7');
const MOVED = 'https://api.github.com/repositories/123/issues/7';
const reply = (status, { location, body } = {}) => ({
  status,
  headers: new Headers(location === undefined ? {} : { location }),
  json: async () => body,
});
const ok = reply(200, { body: { title: 'Moved issue', state: 'open' } });

// runs one lookup with the given answers in order; returns { result | status, calls }
const run = async (...answers) => {
  const calls = [];
  const fetchFn = async (url, options) => {
    calls.push({ url, redirect: options.redirect });
    return answers[calls.length - 1];
  };
  try {
    return { result: await lookupGithubIssue(parsed, { fetchFn, cache: createIssueCache() }), calls };
  } catch (error) {
    return { status: error.statusCode, calls };
  }
};

for (const status of [301, 302, 307, 308]) {
  const { result, calls } = await run(reply(status, { location: MOVED }), ok);
  assert.deepEqual(result, { url: parsed.canonicalUrl, title: 'Moved issue', state: 'open' });
  assert.deepEqual(calls.map((call) => call.redirect), ['manual', 'manual']);
  assert.equal(calls[1].url, MOVED);
}
console.log('ok  301, 302, 307, 308 to api.github.com are followed once; the url stays the original');

const refused = {
  'another host': 'https://evil.example/repos/x',
  'look-alike host': 'https://api.github.com.evil.example/x',
  'http, not https': 'http://api.github.com/repositories/123/issues/7',
  'a port': 'https://api.github.com:8443/x',
  'user info': 'https://user@api.github.com/x',
  'a relative path': '/repositories/123/issues/7',
  'garbage': 'not a url',
  'no Location header': undefined,
};
for (const [name, location] of Object.entries(refused)) {
  const { status, calls } = await run(reply(301, { location }), ok);
  assert.equal(status, 502, name);
  assert.equal(calls.length, 1, `${name}: nothing else may be requested`);
}
console.log(`ok  refused with 502 and no second request: ${Object.keys(refused).join(', ')}`);

const twice = await run(reply(301, { location: MOVED }), reply(301, { location: MOVED }), ok);
assert.equal(twice.status, 502);
assert.equal(twice.calls.length, 2);
console.log('ok  a second redirect is 502');

for (const [answer, expected] of [[404, 404], [403, 429], [429, 429], [500, 502]]) {
  assert.equal((await run(reply(301, { location: MOVED }), reply(answer))).status, expected);
}
console.log('ok  after the redirect: 404 stays 404, 403/429 stay 429, 500 stays 502');
console.log('PASS');
