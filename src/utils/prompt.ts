export async function loadEnquirerPrompt(): Promise<(opts: unknown) => Promise<unknown>> {
  const enquirer = (await import('enquirer')).default
  return (enquirer as { prompt: (opts: unknown) => Promise<unknown> }).prompt
}
