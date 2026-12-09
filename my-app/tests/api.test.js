import test from 'node:test'
import assert from 'node:assert/strict'
import { askQuestion } from '../src/api.js'

test('sends the question and preserves passage evidence', async () => {
  const result = await askQuestion('What is CAP?', { fetcher: async (url, options) => {
    assert.ok(url.endsWith('/ask'))
    assert.deepEqual(JSON.parse(options.body), { question: 'What is CAP?' })
    return { ok: true, json: async () => ({ answer: 'Answer [1]', sources: ['CAP.txt'], citations: [{ id: 1 }], retrieved_context: [{ id: 1 }] }) }
  } })
  assert.equal(result.citations[0].id, 1)
})

test('rate limits have an actionable message', async () => {
  await assert.rejects(askQuestion('Question', { fetcher: async () => ({ ok: false, status: 429 }) }), /Wait a minute/)
})

test('network errors explain how to recover', async () => {
  await assert.rejects(askQuestion('Question', { fetcher: async () => { throw new TypeError('fetch failed') } }), /Check that the API is running/)
})

test('timeout leaves a retryable error', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(askQuestion('Question', { signal: controller.signal, fetcher: async () => { throw new DOMException('Aborted', 'AbortError') } }), /question is saved/)
})

test('malformed payload is rejected', async () => {
  await assert.rejects(askQuestion('Question', { fetcher: async () => ({ ok: true, json: async () => ({ answer: null }) }) }), /unexpected response/)
})

test('unreadable JSON has a recoverable error', async () => {
  await assert.rejects(askQuestion('Question', { fetcher: async () => ({ ok: true, json: async () => { throw new SyntaxError('Invalid JSON') } }) }), /unreadable response/)
})
