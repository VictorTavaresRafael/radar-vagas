/** Workflow que o Vercel Cron dispara: o agendamento do próprio GitHub atrasa horas ou pula. */
export const collectWorkflow = {
  owner: "VictorTavaresRafael",
  repo: "radar-vagas",
  workflow: "collect.yml",
  ref: "main",
} as const;
