import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'
import { safeStorage } from 'electron'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TAG_LENGTH = 16
const KEY_LENGTH = 32

function deriveKey(salt: Buffer): Buffer {
  const machineId = safeStorage.isEncryptionAvailable()
    ? 'uap-machine-key'
    : 'uap-fallback-key'
  return scryptSync(machineId, salt, KEY_LENGTH)
}

export function encrypt(plaintext: string): string {
  const salt = randomBytes(16)
  const iv = randomBytes(IV_LENGTH)
  const key = deriveKey(salt)

  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  const blob = Buffer.concat([salt, iv, tag, encrypted])
  return blob.toString('base64')
}

export function decrypt(ciphertext: string): string {
  const blob = Buffer.from(ciphertext, 'base64')

  const salt = blob.subarray(0, 16)
  const iv = blob.subarray(16, 16 + IV_LENGTH)
  const tag = blob.subarray(16 + IV_LENGTH, 16 + IV_LENGTH + TAG_LENGTH)
  const encrypted = blob.subarray(16 + IV_LENGTH + TAG_LENGTH)

  const key = deriveKey(salt)
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)

  return decipher.update(encrypted) + decipher.final('utf8')
}

export function encryptWithOSKeychain(plaintext: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(plaintext).toString('base64')
  }
  return encrypt(plaintext)
}

export function decryptWithOSKeychain(ciphertext: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.decryptString(Buffer.from(ciphertext, 'base64'))
  }
  return decrypt(ciphertext)
}
