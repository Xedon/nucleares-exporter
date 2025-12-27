import { z } from 'zod'

export const ConfigSchema = z.object({
  simulatorApiUrl: z.string().refine((val) => {
    try {
      new URL(val)
      return true
    } catch {
      return false
    }
  }, { message: 'Invalid URL' }),
  exporterPort: z.number().int().min(1).max(65535),
  simulatorTimeout: z.number().int().min(1).default(5000),
  scrapeTimeout: z.number().int().min(1).default(10000),
  failOnError: z.boolean().default(true),
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  logFormat: z.enum(['json', 'pretty']).default('json'),
})

export type Config = z.infer<typeof ConfigSchema>
