import type { publicConfig } from './public'

declare const __PUBLIC_CONFIG__: Readonly<ReturnType<typeof publicConfig>>

export const env = __PUBLIC_CONFIG__
