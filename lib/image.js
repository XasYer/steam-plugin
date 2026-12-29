import { Version } from '#components'

// Karin 需要 base64 地址，其他框架直接接收 Buffer。
export function imageSource (buffer) {
  return Version.BotName === 'Karin' ? 'base64://' + buffer.toString('base64') : buffer
}
