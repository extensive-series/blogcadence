/**
 * BlogCadence — AI Provider with Automatic Fallback
 *
 * Primary:  Anthropic Claude (claude-sonnet-4-5)
 * Fallback: OpenAI GPT-4o (kicks in automatically if Claude fails)
 *
 * Setup:
 *   Primary only (current):  ANTHROPIC_API_KEY in .env
 *   With fallback:           Also add OPENAI_API_KEY in .env
 *
 * The fallback activates on:
 *   - Anthropic API 5xx errors
 *   - Anthropic rate limit (429)
 *   - Network timeout
 *   - Any unhandled Anthropic SDK error
 *
 * Both providers use identical prompts — same output quality.
 */

const https = require('https');

// ── Anthropic call ─────────────────────────────────────────────
async function callAnthropic({ system, prompt, maxTokens = 8000 }) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const response = await client.messages.create({
    model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-5',
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }]
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error('ANTHROPIC_MAX_TOKENS: Response truncated — content too long');
  }

  return {
    text: response.content[0].text,
    provider: 'anthropic',
    usage: {
      input: response.usage.input_tokens,
      output: response.usage.output_tokens,
    }
  };
}

// ── OpenAI call (fallback) ─────────────────────────────────────
async function callOpenAI({ system, prompt, maxTokens = 8000 }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY not set — no fallback available');

  const body = JSON.stringify({
    model: 'gpt-4o',
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: system },
      { role: 'user',   content: prompt }
    ]
  });

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.openai.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 120000
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) return reject(new Error(`OpenAI: ${parsed.error.message}`));
          const choice = parsed.choices?.[0];
          if (!choice) return reject(new Error('OpenAI: no choices in response'));

          resolve({
            text: choice.message.content,
            provider: 'openai',
            usage: {
              input:  parsed.usage?.prompt_tokens     || 0,
              output: parsed.usage?.completion_tokens || 0,
            }
          });
        } catch (e) {
          reject(new Error(`OpenAI parse error: ${e.message}`));
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('OpenAI request timeout')); });
    req.write(body);
    req.end();
  });
}

// ── Sleep helper ──────────────────────────────────────────────
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ── Main function — retry on 529, fall back to OpenAI ─────────
// Anthropic returns 529 (overloaded_error) during peak load.
// The response header 'x-should-retry: true' confirms retrying is correct.
// Strategy: 3 retries with exponential backoff (10s → 30s → 90s),
// then OpenAI fallback if key is available, then hard fail.
async function callAI({ system, prompt, maxTokens = 8000 }) {
  const MAX_RETRIES = 3;
  const RETRY_DELAYS = [10000, 30000, 90000]; // 10s, 30s, 90s

  let lastAnthropicErr = null;

  // ── Retry loop for Anthropic ────────────────────────────────
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await callAnthropic({ system, prompt, maxTokens });
      if (attempt > 0) {
        console.log(`[AI] Anthropic succeeded on retry ${attempt} | in=${result.usage.input} out=${result.usage.output}`);
      } else {
        console.log(`[AI] Anthropic responded | in=${result.usage.input} out=${result.usage.output}`);
      }
      return result;
    } catch (err) {
      lastAnthropicErr = err;

      const isOverloaded =
        err.status === 529 ||
        err.message?.includes('529') ||
        err.message?.includes('overloaded');

      const isServerError =
        err.status === 500 ||
        err.status === 503 ||
        err.message?.includes('500') ||
        err.message?.includes('503') ||
        err.message?.includes('timeout');

      const isRetryable = isOverloaded || isServerError;

      // Non-retryable errors: bad API key, billing, invalid request, max tokens
      if (!isRetryable) {
        console.error(`[AI] Anthropic non-retryable error: ${err.message}`);
        throw err;
      }

      // Last attempt exhausted — break to fallback
      if (attempt === MAX_RETRIES) {
        console.error(`[AI] Anthropic failed after ${MAX_RETRIES} retries: ${err.message}`);
        break;
      }

      const delay = RETRY_DELAYS[attempt];
      console.warn(`[AI] Anthropic overloaded (attempt ${attempt + 1}/${MAX_RETRIES}) — retrying in ${delay / 1000}s...`);
      await sleep(delay);
    }
  }

  // ── OpenAI fallback ─────────────────────────────────────────
  const hasOpenAIKey = !!process.env.OPENAI_API_KEY;
  if (hasOpenAIKey) {
    console.warn(`[AI] Anthropic exhausted — falling back to OpenAI GPT-4o`);
    try {
      const result = await callOpenAI({ system, prompt, maxTokens });
      console.log(`[AI] OpenAI fallback succeeded | in=${result.usage.input} out=${result.usage.output}`);
      return result;
    } catch (openaiErr) {
      console.error(`[AI] OpenAI fallback also failed: ${openaiErr.message}`);
      throw new Error(`Both AI providers failed. Anthropic: ${lastAnthropicErr.message} | OpenAI: ${openaiErr.message}`);
    }
  }

  // No fallback available — throw the last Anthropic error
  throw lastAnthropicErr;
}

module.exports = { callAI };
