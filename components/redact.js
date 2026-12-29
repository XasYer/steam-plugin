// 统一隐藏错误和日志中的代理、API Key 与本次请求携带的登录凭据。
export function redact (value, steam = {}, extra = []) {
  let text = String(value?.message ?? value ?? '')
  const secrets = new Set([...(steam.apiKey || []), ...extra])
  for (const field of ['proxy', 'apiProxy', 'storeProxy', 'commonProxy', 'communityProxy']) {
    for (const part of String(steam[field] || '').split(/[,，;；\n]/)) {
      const url = part.trim()
      if (!url) continue
      text = text.replaceAll(url, '[代理地址]')
      try {
        const { host, username, password } = new URL(url)
        if (host) text = text.replaceAll(host, '[代理地址]')
        for (const credential of [username, password]) {
          if (credential) {
            secrets.add(credential)
            secrets.add(decodeURIComponent(credential))
          }
        }
      } catch { /* 代理格式错误时仍隐藏原始配置 */ }
    }
  }
  text = text.replace(/(https?:\/\/)[^/\s@]+@/gi, '$1***@')
    .replace(/((?:^|[?&\s])(?:key|access_token|refresh_token)=)[^&\s]+/gi, '$1***')
    .replace(/((?:authorization|cookie|x-webapi-key):\s*)[^\r\n]+/gi, '$1***')
  for (const secret of [...secrets].filter(Boolean).sort((a, b) => b.length - a.length)) {
    text = text.replaceAll(String(secret), '***')
  }
  return text
}
