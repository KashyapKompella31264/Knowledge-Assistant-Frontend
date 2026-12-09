const configuredUrl = import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8000'
export const API_BASE = configuredUrl.replace(/\/ask\/?$/, '').replace(/\/$/, '')

export async function askQuestion(question, { signal, fetcher = fetch } = {}) {
  let response
  try {
    response = await fetcher(`${API_BASE}/ask`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }), signal,
    })
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError' || error.name === 'TimeoutError') {
      throw new Error('The request timed out. Your question is saved; please retry.', { cause: error })
    }
    throw new Error('Cannot reach the assistant. Check that the API is running and try again.', { cause: error })
  }
  if (!response.ok) {
    const messages = {
      429: 'Too many questions. Wait a minute, then retry.',
      422: 'Please enter a question between 1 and 1,000 characters.',
      503: 'The assistant is starting up. Please try again shortly.',
      502: 'The answer provider is unavailable. Please retry in a moment.',
    }
    throw new Error(messages[response.status] || 'Something went wrong. Please try again.')
  }
  let data
  try {
    data = await response.json()
  } catch (error) {
    throw new Error('The API returned an unreadable response. Please retry.', { cause: error })
  }
  if (typeof data.answer !== 'string' || !Array.isArray(data.sources)) {
    throw new Error('The API returned an unexpected response. Please retry.')
  }
  return {
    ...data,
    citations: Array.isArray(data.citations) ? data.citations : [],
    retrieved_context: Array.isArray(data.retrieved_context) ? data.retrieved_context : [],
  }
}
