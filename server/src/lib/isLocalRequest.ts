// "Máy chính" = máy đang chạy server: địa chỉ loopback hoặc trùng 1 IPv4 của chính máy này.
import os, { type NetworkInterfaceInfo } from 'node:os'
import type { Request } from 'express'

/** Bỏ tiền tố IPv6 của địa chỉ IPv4 (`::ffff:192.168.1.10` → `192.168.1.10`). */
export function normalizeIp(ip: string | undefined): string {
  if (!ip) return ''
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip
}

export function isLocalAddress(
  ip: string | undefined,
  interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = os.networkInterfaces(),
): boolean {
  const address = normalizeIp(ip)
  if (!address) return false
  if (address === '::1' || address.startsWith('127.')) return true
  return Object.values(interfaces).some((list) => list?.some((info) => info.family === 'IPv4' && info.address === address))
}

/** Địa chỉ máy gửi request (không tin header X-Forwarded-For: server không đứng sau proxy). */
export function requestIp(req: Request): string {
  return normalizeIp(req.socket.remoteAddress)
}

export function isLocalRequest(req: Request): boolean {
  return isLocalAddress(requestIp(req))
}
