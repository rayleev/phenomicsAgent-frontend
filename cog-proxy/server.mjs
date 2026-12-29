/**
 * 水稻 COG 只读 Range 代理（临时生产方案）。
 *
 * 浏览器通过前端同源地址访问：
 *   GET /cog/rgb/:YYYYMMDD/:Pxx.tif
 *
 * 服务端使用 S3 只读凭证签名后请求 Silo，并原样透传 Range/206 响应。
 * 不在浏览器暴露长期密钥，不做 JPEG 转码，也不缓存完整影像。
 */
import http from 'node:http'
import crypto from 'node:crypto'
import { Readable } from 'node:stream'

const PORT = Number(process.env.PORT || 8901)
const HOST = process.env.HOST || '0.0.0.0'

const S3_ENDPOINT = process.env.S3_ENDPOINT || 'http://10.33.105.152:9000'
const S3_BUCKET = process.env.S3_BUCKET || 'agri-rs'
const S3_PREFIX = (process.env.S3_PREFIX || 'rs-rice-2025').replace(/^\/+|\/+$/g, '')
const S3_REGION = process.env.S3_REGION || 'us-east-1'
const S3_ACCESS_KEY_ID = process.env.S3_ACCESS_KEY_ID || ''
const S3_SECRET_ACCESS_KEY = process.env.S3_SECRET_ACCESS_KEY || ''

for (const name of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_PREFIX', 'S3_REGION']) {
  if (!process.env[name]) console.warn(`[rice-cog-proxy] ${name} is not set, using built-in default`)
}

const LEGACY_UPSTREAM = (process.env.UPSTREAM || 'http://10.33.105.152:8899').replace(/\/$/, '')
const s3Endpoint = new URL(S3_ENDPOINT)

if (!S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
  console.warn('[rice-cog-proxy] S3 credentials are missing; falling back to legacy upstream')
}

const s3Key = (date, plot) => `${S3_PREFIX}/rgb/${date}/${plot}.tif`
const upstreamUrl = (date, plot) => (
  S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY
    ? signedS3Url(s3Key(date, plot))
    : `${LEGACY_UPSTREAM}/rice/rgb/${date}/${plot}.tif`
)

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest()
}

function signedS3Url(key) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const service = 's3'
  const credentialScope = `${dateStamp}/${S3_REGION}/${service}/aws4_request`
  const canonicalUri = `/${S3_BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`
  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${S3_ACCESS_KEY_ID}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': '3600',
    'X-Amz-SignedHeaders': 'host',
  })

  const canonicalQuery = [...queryParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
  const canonicalHeaders = `host:${s3Endpoint.host}\n`
  const signedHeaders = 'host'
  const payloadHash = 'UNSIGNED-PAYLOAD'
  const canonicalRequest = [
    'GET', canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash,
  ].join('\n')
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n')

  let signingKey = hmac(`AWS4${S3_SECRET_ACCESS_KEY}`, dateStamp)
  signingKey = hmac(signingKey, S3_REGION)
  signingKey = hmac(signingKey, service)
  signingKey = hmac(signingKey, 'aws4_request')
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex')

  return `${S3_ENDPOINT}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
  })
  res.end(body)
}

function describeError(err) {
  const cause = err?.cause
  return {
    name: err?.name || 'Error',
    message: err?.message || String(err),
    code: err?.code || cause?.code || undefined,
    errno: err?.errno || cause?.errno || undefined,
    syscall: err?.syscall || cause?.syscall || undefined,
    hostname: err?.hostname || cause?.hostname || undefined,
    host: cause?.host || undefined,
    port: cause?.port || undefined,
    cause: cause ? {
      name: cause.name,
      message: cause.message,
      code: cause.code,
    } : undefined,
  }
}

async function proxyCog(req, res, date, plot) {
  const target = upstreamUrl(date, plot)
  const headers = new Headers()
  for (const name of ['range', 'if-match', 'if-none-match', 'if-modified-since']) {
    const value = req.headers[name]
    if (value) headers.set(name, Array.isArray(value) ? value.join(',') : value)
  }

  let upstream
  try {
    upstream = await fetch(target, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers,
      redirect: 'follow',
    })
  } catch (err) {
    const detail = describeError(err)
    console.error('[rice-cog-proxy] upstream request failed', {
      date,
      plot,
      endpoint: target.replace(/([?&]X-Amz-Signature=)[^&]+/, '$1<redacted>'),
      ...detail,
    })
    return sendJson(res, 502, {
      error: 'cog_upstream_unreachable',
      date,
      plot,
      mode: S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY ? 's3' : 'legacy',
      endpoint: S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY ? S3_ENDPOINT : LEGACY_UPSTREAM,
      detail,
    })
  }

  const passthroughHeaders = [
    'content-type',
    'content-length',
    'content-range',
    'accept-ranges',
    'etag',
    'last-modified',
    'cache-control',
    'x-amz-request-id',
  ]
  const outHeaders = {
    'access-control-allow-origin': '*',
  }
  for (const name of passthroughHeaders) {
    const value = upstream.headers.get(name)
    if (value) outHeaders[name] = value
  }

  res.writeHead(upstream.status, outHeaders)
  if (req.method === 'HEAD' || !upstream.body) {
    res.end()
    return
  }
  Readable.fromWeb(upstream.body).pipe(res)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = decodeURIComponent(url.pathname)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,HEAD,OPTIONS',
      'access-control-allow-headers': 'range,if-match,if-none-match,if-modified-since,content-type',
      'access-control-max-age': '86400',
    })
    return res.end()
  }

  if (pathname === '/health' && req.method === 'GET') {
    const useS3 = !!(S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY)
    return sendJson(res, 200, {
      ok: true,
      service: 'rice-cog-proxy',
      mode: useS3 ? 's3' : 'legacy',
      endpoint: useS3 ? S3_ENDPOINT : LEGACY_UPSTREAM,
      bucket: useS3 ? S3_BUCKET : undefined,
      prefix: useS3 ? S3_PREFIX : undefined,
      accessKeyIdConfigured: !!S3_ACCESS_KEY_ID,
      secretAccessKeyConfigured: !!S3_SECRET_ACCESS_KEY,
      source: useS3 ? `s3://${S3_BUCKET}/${S3_PREFIX}` : LEGACY_UPSTREAM,
    })
  }

  if (pathname === '/diag' && req.method === 'GET') {
    const target = upstreamUrl('20250714', 'P01')
    try {
      const upstream = await fetch(target, {
        method: 'GET',
        headers: { Range: 'bytes=0-15' },
        redirect: 'follow',
      })
      const buffer = Buffer.from(await upstream.arrayBuffer())
      return sendJson(res, upstream.ok || upstream.status === 206 ? 200 : 502, {
        ok: upstream.status === 206,
        status: upstream.status,
        contentType: upstream.headers.get('content-type'),
        contentRange: upstream.headers.get('content-range'),
        bytes: buffer.toString('hex'),
      })
    } catch (err) {
      return sendJson(res, 502, { ok: false, ...describeError(err) })
    }
  }

  const cogMatch = pathname.match(/^\/cog\/rgb\/(\d{8})\/(P\d{2})\.tif$/i)
  if (cogMatch && (req.method === 'GET' || req.method === 'HEAD')) {
    return proxyCog(req, res, cogMatch[1], cogMatch[2].toUpperCase())
  }

  return sendJson(res, 404, { error: 'not_found', path: pathname })
})

server.listen(PORT, HOST, () => {
  console.log(`[rice-cog-proxy] listening on http://${HOST}:${PORT}`)
  if (S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY) {
    console.log(`[rice-cog-proxy] source s3://${S3_BUCKET}/${S3_PREFIX}/rgb/<date>/<plot>.tif via ${S3_ENDPOINT}`)
  } else {
    console.log(`[rice-cog-proxy] fallback upstream ${LEGACY_UPSTREAM}/rice/rgb/<date>/<plot>.tif`)
  }
})
